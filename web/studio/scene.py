"""The photo studio: models the station and the things of the home, and renders them in Cycles.

    blender -b --factory-startup -P web/studio/scene.py -- station OUT --angle -26 --size 1200 --samples 256

Every picture is lit three ways at once with light groups, so one render gives the day picture,
the night picture and the object's own light by itself:

    NAME-day.png    on a light page, with its shadow
    NAME-night.png  on a dark page, with the faint light it stands in
    NAME-day-glow.png, NAME-night-glow.png   what its own light adds, to be drawn with `lighter`
    lamp-day-light.png, lamp-night-light.png   the lamp's light as a mask, for any colour
"""
import argparse
import math
import os
import struct
import sys
import zlib

import bpy
import numpy as np
from mathutils import Matrix, Vector

RIGS = ("day", "night", "glow")
MM = 0.01  # One Blender unit is 10 cm, so a millimetre is 0.01.


# ---------------------------------------------------------------- shapes

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.0,)


def mesh(name, verts, faces, mats, face_mats=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(m)
    if face_mats is not None:
        me.polygons.foreach_set("material_index", face_mats)
    me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def loft(name, loops, mats, bands=None, close_start=True, close_end=True):
    """Joins closed loops of equal length into one skin. `bands[i]` is the material between i and i+1."""
    n = len(loops[0])
    verts = np.concatenate([np.asarray(l, float) for l in loops])
    faces, fm = [], []
    for i in range(len(loops) - 1):
        a, b = i * n, (i + 1) * n
        for k in range(n):
            j = (k + 1) % n
            faces.append((a + k, a + j, b + j, b + k))
        fm += [bands[i] if bands else 0] * n
    extra = []
    for want, at, rev in ((close_start, 0, True), (close_end, len(loops) - 1, False)):
        if want:
            c = len(verts) + len(extra)
            extra.append(np.mean(loops[at], axis=0))
            for k in range(n):
                j = (k + 1) % n
                p, q = at * n + k, at * n + j
                faces.append((c, q, p) if rev else (c, p, q))
            fm += [(bands[0 if rev else -1]) if bands else 0] * n
    if extra:
        verts = np.concatenate([verts, np.array(extra)])
    return mesh(name, verts, faces, mats, fm)


def arch(w, h, rc, n=2.25, count=(40, 24, 40, 120)):
    """An arch standing on y = 0, counter-clockwise from the bottom middle. Its curvature eases in
    and out, so reflections run over it without a kink."""
    bottom, corner, side, top = count
    a = w / 2
    b = a * 1.02
    y0 = h - b
    pts = []

    def quarter(cx, cy, sx, sy, k):
        for i in range(k):
            t = i / k * math.pi / 2
            yield cx + sx * math.sin(t) ** (2 / 2.5) * rc, cy + sy * math.cos(t) ** (2 / 2.5) * rc

    half = a - rc
    pts += [(half * i / bottom, 0) for i in range(bottom)]
    pts += list(quarter(half, rc, 1, -1, corner))
    pts += [(a, rc + (y0 - rc) * i / side) for i in range(side)]
    for i in range(top):
        t = i / top * math.pi
        c, s = math.cos(t), math.sin(t)
        pts.append((a * math.copysign(abs(c) ** (2 / n), c), y0 + b * abs(s) ** (2 / n)))
    right = pts[: bottom + corner + side]
    pts += [(-a, y0 + (rc - y0) * i / side) for i in range(side)]
    left_corner = [(-x, y) for x, y in quarter(half, rc, 1, -1, corner)]
    pts += [left_corner[0 - i] if i else (-a, rc) for i in range(corner)]
    pts += [(-half + half * i / bottom, 0) for i in range(bottom)]
    del right
    return np.array(pts)


def inset(loop, d):
    """The same loop, moved inwards by `d`."""
    t = np.roll(loop, -1, 0) - np.roll(loop, 1, 0)
    ln = np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    t = t / ln
    return loop + np.stack([-t[:, 1], t[:, 0]], 1) * d


def at(loop, depth, lift=0.0):
    """Puts a flat loop into the world: x to the right, z up, `depth` towards the camera (-y)."""
    return np.stack([loop[:, 0], np.full(len(loop), -depth), loop[:, 1] + lift], 1) * MM


def soft(steps, n=2.4):
    """A quarter turn from (0, 0) to (1, 1), for edges."""
    out = []
    for i in range(steps + 1):
        t = i / steps * math.pi / 2
        out.append((1 - math.cos(t) ** (2 / n), math.sin(t) ** (2 / n)))
    return out


def turned(name, profile, mats, bands=None, seg=256, n=2.0):
    """A turned body from (radius, height) pairs. `n` above 2 makes its plan squarer."""
    loops = []
    for r, z in profile:
        t = np.arange(seg) / seg * 2 * math.pi
        c, s = np.cos(t), np.sin(t)
        x = np.sign(c) * np.abs(c) ** (2 / n) * r
        y = np.sign(s) * np.abs(s) ** (2 / n) * r
        loops.append(np.stack([x, y, np.full(seg, z)], 1) * MM)
    return loft(name, loops, mats, bands)


def rounded_rect(w, h, r, count=24):
    """A rectangle with eased corners around the origin, counter-clockwise."""
    pts = []
    for cx, cy, sx, sy, flip in ((1, -1, 1, -1, 0), (1, 1, 1, 1, 1), (-1, 1, -1, 1, 0), (-1, -1, -1, -1, 1)):
        for i in range(count + 1):
            t = i / count * math.pi / 2
            u, v = math.sin(t) ** (2 / 2.5) * r, math.cos(t) ** (2 / 2.5) * r
            if flip:
                u, v = v, u
            pts.append((cx * (w / 2 - r) + sx * u, cy * (h / 2 - r) + sy * v))
    out = []
    for p in pts:
        if not out or math.dist(p, out[-1]) > 1e-6:
            out.append(p)
    if math.dist(out[0], out[-1]) < 1e-6:
        out.pop()
    # Long straight sides get points of their own, so shading stays even.
    full = []
    for i, p in enumerate(out):
        q = out[(i + 1) % len(out)]
        k = max(1, int(math.dist(p, q) / 6))
        full += [(p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k) for j in range(k)]
    return np.array(full)


def slab(name, w, h, depth, r, edge, mats, lift=0.0, front=0.0, steps=10, face_inset=0.0, face_mat=None):
    """A flat body with soft edges, its front at `front`. An inset face can carry its own material."""
    loop = rounded_rect(w, h, r)
    loops, bands = [], []

    def add(l, d, m=0):
        if loops:
            bands.append(m)
        loops.append(at(l, d, lift))

    add(inset(loop, edge), front - depth)
    for u, v in soft(steps)[1:]:
        add(inset(loop, edge * (1 - v)), front - depth + edge * u)
    for u, v in reversed(soft(steps)):
        add(inset(loop, edge * (1 - v)), front - edge * u)
    if face_inset:
        add(inset(loop, face_inset), front)
        add(inset(loop, face_inset + .25), front - .3)
        bands[-1] = 1 if len(mats) > 2 else 0
        add(inset(loop, face_inset + .3), front - .3, len(mats) - 1)
    bands_end = len(mats) - 1 if face_inset else 0
    o = loft(name, loops, mats, bands + [bands_end])
    return o


# ---------------------------------------------------------------- materials

def material(name, base, metal=0.0, rough=0.5, **more):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(base) if isinstance(base, str) else base
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m


def grain(m, scale, strength, rough_by=0.0):
    """The fine grain of blasted metal or fired clay."""
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    no = nt.nodes.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = scale
    no.inputs["Detail"].default_value = 3
    bu = nt.nodes.new("ShaderNodeBump")
    bu.inputs["Strength"].default_value = strength
    bu.inputs["Distance"].default_value = 0.0008
    nt.links.new(co.outputs["Object"], no.inputs["Vector"])
    nt.links.new(no.outputs["Fac"], bu.inputs["Height"])
    nt.links.new(bu.outputs["Normal"], b.inputs["Normal"])
    if rough_by:
        r = b.inputs["Roughness"].default_value
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = r - rough_by
        mr.inputs["To Max"].default_value = r + rough_by
        nt.links.new(no.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
    return m


def emitter(name, colour, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.name = "Emission"
    e.inputs["Color"].default_value = colour
    e.inputs["Strength"].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


EMBER = (1.0, 0.235, 0.035, 1.0)


def ember(strength, seen=2.0, mirrored=7.0, tube=None):
    """Embers light their surroundings strongly, but the eye sees their colour, not white. So the
    camera and mirrors get a dimmer light than the walls do."""
    m = emitter("ember light", EMBER, strength)
    nt = m.node_tree
    lp = nt.nodes.new("ShaderNodeLightPath")
    a, b = nt.nodes.new("ShaderNodeMix"), nt.nodes.new("ShaderNodeMix")
    a.inputs[2].default_value, a.inputs[3].default_value = strength, mirrored
    b.inputs[3].default_value = seen
    nt.links.new(lp.outputs["Is Glossy Ray"], a.inputs[0])
    nt.links.new(lp.outputs["Is Camera Ray"], b.inputs[0])
    nt.links.new(a.outputs[0], b.inputs[2])
    nt.links.new(b.outputs[0], nt.nodes["Emission"].inputs["Strength"])
    if tube:
        # Unlit, it is a rod of frosted glass and not a black gap.
        glass = nt.nodes.new("ShaderNodeBsdfPrincipled")
        glass.inputs["Base Color"].default_value = srgb(tube)
        glass.inputs["Roughness"].default_value = .28
        add = nt.nodes.new("ShaderNodeAddShader")
        nt.links.new(nt.nodes["Emission"].outputs[0], add.inputs[0])
        nt.links.new(glass.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
    return m


def shell_metal():
    return grain(material("shell", "#5B6470", 1.0, .36), 900, .35, .03)


# ---------------------------------------------------------------- the station

def station():
    shell = shell_metal()
    bright = material("bright edge", "#E9D8CB", 1.0, .13)
    copper = grain(material("copper", "#DDAE95", 1.0, .40), 700, .2, .02)
    groove = material("groove", "#0B0C0E", 0.0, .6)
    foot = material("foot", "#15171A", 0.0, .55)

    W, H, D = 136, 122, 78
    outer = arch(W, H, 20)
    NW, NH, ND = 70, 78, 37
    niche = arch(NW, NH, 9)
    lift = 16  # The niche floor stands this far above the bottom of the body.
    foot_gap = 2.6
    front, back = D / 2, -D / 2
    loops, bands = [], []

    def add(l, d, m=0, up=0.0):
        if loops:
            bands.append(m)
        loops.append(at(l, d, up + foot_gap))

    E = 11.0
    flat = inset(outer, E)
    middle = np.array([0, H * .45])
    # Shrunk towards the middle, not inset further, which would fold the corners over themselves.
    for k in (.35, .7):
        add(middle + (flat - middle) * k, back)
    add(flat, back)
    for u, v in soft(18)[1:]:
        add(inset(outer, E * (1 - v)), back + E * u)
    # A fine parting line where the back comes off.
    seam = back + 17
    add(outer, seam - .35)
    add(inset(outer, .7), seam - .3, 2)
    add(inset(outer, .7), seam + .3, 2)
    add(outer, seam + .35, 2)
    for i in range(1, 7):
        add(outer, seam + .35 + (front - E - seam - .35) * i / 6)
    for u, v in reversed(soft(18)[:-1]):
        add(inset(outer, E * (1 - v)), front - E * u)
    # Across the front to the niche, a polished edge, then in.
    lip = inset(niche, -1.5)
    a, b = inset(outer, E), lip + np.array([0, lift])
    for i in (1, 2, 3):
        add(a + (b - a) * i / 4, front)
    add(b, front)
    add(inset(niche, -1.35) + np.array([0, lift]), front - .06)
    for i in range(1, 7):
        t = i / 6 * math.pi / 2
        add(inset(niche, -1.35 * math.cos(t)) + np.array([0, lift]), front - .06 - 1.6 * math.sin(t), 1)
    # The niche is an apse: its walls curve round into a half dome over a level floor.
    rim = front - 1.66
    for i in range(1, 5):
        add(niche + np.array([0, lift]), rim - 5 * i / 4, 3)
    for i in range(1, 41):
        t = i / 40 * math.pi / 2 * .985
        add(niche * math.cos(t) ** (2 / 2.15) + np.array([0, lift]), rim - 5 - ND * math.sin(t) ** (2 / 2.15), 3)
    body = loft("body", loops, [shell, bright, groove, copper], bands)

    parts = [body]
    foot_loop = rounded_rect(W - 34, D - 22, 14)
    parts.append(loft("foot", [np.stack([foot_loop[:, 0], foot_loop[:, 1], np.full(len(foot_loop), z)], 1) * MM for z in (0, foot_gap + .5)], [foot]))

    # The ember line: a slim thread of lit glass that follows the foot of the apse.
    seg, thread, r = 24, [], .95
    way = []
    for i in range(121):
        t = math.radians(16 + 148 * i / 120)
        way.append((NW / 2 * .80 * math.cos(t), rim - 5 - ND * .80 * math.sin(t)))
    way = np.array(way)
    run = np.gradient(way, axis=0)
    run /= np.linalg.norm(run, axis=1, keepdims=True)
    for i, ((x, d), (tx, td)) in enumerate(zip(way, run)):
        end = min(i, 120 - i)
        rr = r * math.sqrt(max(.004, 1 - max(0, 1 - end / 1.6) ** 2))
        q = np.arange(seg) / seg * 2 * math.pi
        thread.append(np.stack([x - td * rr * np.cos(q), -(d + tx * rr * np.cos(q)), foot_gap + lift + r * .7 + rr * np.sin(q)], 1) * MM)
    line = loft("ember", thread, [ember(105, tube="#E8C3A8")])
    line.lightgroup = "glow"
    parts.append(line)

    # The back: two sockets and rows of holes to breathe through.
    dark = material("socket", "#050506", 0.0, .5)
    steel = material("steel", "#A9ADB2", 1.0, .3)
    for x, z, w, h, rr in ((-16, 21, 9.0, 3.3, 1.6), (12, 22.5, 15.5, 12.5, 1.4)):
        loop = rounded_rect(w, h, rr, 8)
        ring = [np.stack([-l[:, 0] + x, np.full(len(l), -d), l[:, 1] + z], 1) * MM
                for l, d in ((inset(loop, -.7), back - .02), (loop, back - .25), (loop, back - .05))]
        parts.append(loft("socket", ring, [steel, dark], [0, 1, 1], close_start=False))
    verts, faces = [], []
    for row in range(7):
        for col in range(-row_len(row), row_len(row) + 1):
            x, z = col * 5.2 + (2.6 if row % 2 else 0), 48 + row * 4.5
            c = len(verts)
            k = 16
            verts += [((x + 1.05 * math.cos(2 * math.pi * i / k)) * MM, (-back + .03) * MM, (z + foot_gap + 1.05 * math.sin(2 * math.pi * i / k)) * MM) for i in range(k)]
            faces.append(tuple(c + i for i in range(k)))
    parts.append(mesh("holes", verts, faces, [dark], smooth=False))
    return parts, dict(target=(0, 0, 60 * MM), width=196 * MM, pitch=9, angle=-26)


def row_len(row):
    return (6, 6, 6, 5, 5, 4, 3)[row]


# ---------------------------------------------------------------- the things of the home

def knit(name, point, wales, courses, thick, mat, per=(12, 10), closed=True):
    """A skin of real stitches. `point(u, v)` gives places and normals for grids of 0 to 1."""
    nu, nv = wales * per[0], courses * per[1]
    u = np.arange(nu + (0 if closed else 1)) / nu
    v = np.arange(nv + 1) / nv
    U, V = np.meshgrid(u, v)
    pos, nor = point(U, V)
    a = np.abs((U * wales) % 1 - .5) * 2
    # Two slanted legs per stitch, meeting in a V.
    leg = np.sin(np.pi * np.clip(a, 0, 1)) ** .7
    run = np.abs(np.sin(np.pi * (V * courses + .55 * a))) ** .45
    pos = pos + nor * (leg * run * thick)[..., None]
    h, w = U.shape
    verts = pos.reshape(-1, 3) * MM
    i = np.arange(h - 1)[:, None] * w
    k = np.arange(w if closed else w - 1)[None, :]
    j = (k + 1) % w
    quads = np.stack([i + k, i + j, i + w + j, i + w + k], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set("vertex_index", quads.ravel().astype(np.int32))
    me.polygons.add(len(quads))
    me.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    me.materials.append(mat)
    me.update(calc_edges=True)
    me.polygons.foreach_set("use_smooth", [True] * len(quads))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def yarn(name, base):
    m = material(name, base, 0, .88)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Sheen Weight"].default_value = .35
    b.inputs["Sheen Roughness"].default_value = .45
    return grain(m, 500, .5)


def along(profile):
    """Turns a smooth outline of (radius, height) into a function of its own length."""
    p = np.array(profile, float)
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    d /= d[-1]
    t = np.gradient(p, d, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)

    def look(v):
        r, z = np.interp(v, d, p[:, 0]), np.interp(v, d, p[:, 1])
        tr, tz = np.interp(v, d, t[:, 0]), np.interp(v, d, t[:, 1])
        return r, z, tz, -tr
    return look


def glow_bar(length, r, place, strength, seg=32):
    prof = [(-length / 2 + r * (1 - math.cos(t)), r * math.sin(t)) for t in np.linspace(0, math.pi / 2, 9)]
    prof += [(-x, y) for x, y in reversed(prof)]
    rings = []
    for x, rr in prof:
        t = np.arange(seg) / seg * 2 * math.pi
        rings.append(np.stack([np.full(seg, x) + place[0], place[1] + rr * np.cos(t), place[2] + rr * np.sin(t)], 1) * MM)
    o = loft("ember", rings, [ember(strength)])
    o.lightgroup = "glow"
    return o


def picture_light(name, strength):
    """What a screen shows from across the room: a warm horizon."""
    m = emitter(name, (1, 1, 1, 1), strength)
    nt = m.node_tree
    co = nt.nodes.new("ShaderNodeTexCoord")
    se = nt.nodes.new("ShaderNodeSeparateXYZ")
    no = nt.nodes.new("ShaderNodeTexNoise")
    no.inputs["Scale"].default_value = 1.6
    no.inputs["Detail"].default_value = 1
    ad = nt.nodes.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    ad.inputs[1].default_value = .35
    ra = nt.nodes.new("ShaderNodeValToRGB")
    e = ra.color_ramp.elements
    e[0].position, e[0].color = .16, (.010, .006, .008, 1)
    e[1].position, e[1].color = 1.0, (.006, .010, .020, 1)
    for at_, c in ((.34, (.16, .030, .012, 1)), (.47, (.78, .20, .045, 1)), (.60, (.42, .125, .075, 1)), (.80, (.055, .050, .075, 1))):
        n = e.new(at_)
        n.color = c
    nt.links.new(co.outputs["Generated"], se.inputs[0])
    nt.links.new(co.outputs["Generated"], no.inputs["Vector"])
    nt.links.new(no.outputs["Fac"], ad.inputs[0])
    nt.links.new(se.outputs["Z"], ad.inputs[2])
    nt.links.new(ad.outputs[0], ra.inputs[0])
    nt.links.new(ra.outputs[0], nt.nodes["Emission"].inputs["Color"])
    see_through(nt)
    return m


def see_through(nt):
    """Adds light without hiding what is behind it, so dark glass keeps its reflections."""
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    add = nt.nodes.new("ShaderNodeAddShader")
    nt.links.new(nt.nodes["Emission"].outputs[0], add.inputs[0])
    nt.links.new(clear.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], out.inputs[0])


def glass_black(name="glass"):
    return material(name, "#08090B", 0, .06, Coat_Weight=1.0, Coat_Roughness=.03)


def speaker():
    """A low round loudspeaker in a knitted sleeve."""
    look = along([(50 * math.sin(t) ** (2 / 2.7) if t < math.pi / 2 else 50 * math.sin(t) ** (2 / 3.2),
                   36 - 34 * math.copysign(abs(math.cos(t)) ** (2 / 2.7), math.cos(t))) for t in np.linspace(.62, math.pi - .62, 120)])

    def point(u, v):
        r, z, nr, nz = look(v)
        c, s = np.cos(u * 2 * np.pi), np.sin(u * 2 * np.pi)
        return np.stack([r * c, r * s, z], -1), np.stack([nr * c, nr * s, nz], -1)

    parts = [knit("sleeve", point, 118, 38, .95, yarn("lichen", "#6F7C68"))]
    metal = shell_metal()
    bright = material("bright edge", "#E9D8CB", 1.0, .16)
    r1, z1, *_ = [float(x) for x in look(1.0)]
    r0, z0, *_ = [float(x) for x in look(0.0)]
    top = [(r1 + .6, z1 - .6), (r1 + .7, z1 + .3), (r1 + .2, z1 + .9), (r1 - .7, z1 + .9), (r1 - 1.4, z1 + .3)]
    top += [(r1 - 1.6 - (r1 - 1.6) * i / 14, z1 + .1 - 2.6 * math.sin(i / 14 * math.pi / 2)) for i in range(14)]
    parts.append(turned("dish", top, [metal, bright], [1, 1, 1, 1] + [0] * 14))
    parts.append(turned("ring", [(r0 - 1, 0), (r0 + .8, 0), (r0 + 1.3, .5), (r0 + 1.3, z0 - .3), (r0, z0 + .4)], [metal]))
    # The same ember line as the station, on the front of the dish.
    parts.append(glow_bar(17, .9, (0, -r1 * .62, z1 - .4), 40))
    return parts, dict(target=(0, 0, 43 * MM), width=152 * MM, pitch=14)


def display():
    """A small screen leaning on a knitted foot."""
    bone = grain(material("bone", "#D9D5CC", 0, .45), 500, .15)
    lean = math.radians(14)
    screen = slab("screen", 172, 112, 9, 15, 3.2, [bone, bone, glass_black()], face_inset=1.6)
    lit = slab("picture", 158, 98, .2, 9, .05, [picture_light("horizon", 1.15)])
    lit.lightgroup = "glow"
    for o in (screen, lit):
        o.data.transform(Matrix.Rotation(-lean, 4, "X"))
        shift = Vector((0, 0, 64 * MM))
        if o is lit:
            shift += Vector((0, -.12 * MM * math.cos(lean), .12 * MM * math.sin(lean)))
        o.data.transform(Matrix.Translation(shift))
    look = along([(34 * math.sin(t) ** (2 / 3.4), 22 - 21 * math.copysign(abs(math.cos(t)) ** (2 / 3.4), math.cos(t))) for t in np.linspace(.35, math.pi - .2, 90)])

    def point(u, v):
        r, z, nr, nz = look(v)
        c, s = np.cos(u * 2 * np.pi), np.sin(u * 2 * np.pi)
        k = 1.75
        return np.stack([r * k * c, 24 + r * .82 * s, z], -1), np.stack([nr * c, nr * s, nz], -1)

    foot = knit("foot", point, 120, 26, .8, yarn("oat", "#8E8A80"))
    return [screen, lit, foot], dict(target=(0, 0, 63 * MM), width=226 * MM, pitch=9, angle=-20)


def tv():
    metal = shell_metal()
    panel = slab("panel", 1240, 706, 26, 14, 5, [metal, metal, glass_black()], lift=408, face_inset=4)
    lit = slab("picture", 1218, 684, .4, 8, .1, [picture_light("film", 1.1)], lift=408, front=.6)
    lit.lightgroup = "glow"
    parts = [panel, lit]
    for side in (-1, 1):
        leg = slab("leg", 15, 60, 210, 7, 3, [metal], lift=28, front=105)
        leg.location.x = 0
        for v in leg.data.vertices:
            v.co.x += side * 400 * MM
        parts.append(leg)
    for o in parts:
        o.scale = (.13,) * 3
    return parts, dict(target=(0, 0, 55 * MM), width=196 * MM, pitch=8, angle=-20)


def soundbar():
    metal = shell_metal()
    L, H, D = 860, 64, 98
    loop = rounded_rect(D, H, 30, 40)
    # Even steps around the section, for even stitches.
    ring = np.vstack([loop, loop[:1]])
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))])
    run /= run[-1]
    t = np.gradient(ring, run, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)

    def point(u, v):
        a, b = np.interp(u, run, ring[:, 0]), np.interp(u, run, ring[:, 1])
        na, nb = np.interp(u, run, t[:, 1]), np.interp(u, run, -t[:, 0])
        x = (v - .5) * (L - 60)
        return np.stack([x, a, b + H / 2 + 8], -1), np.stack([np.zeros_like(x), na, nb], -1)

    parts = [knit("sleeve", point, 46, 118, 2.6, yarn("slate yarn", "#4D5560"), per=(10, 10))]
    for side in (-1, 1):
        loops = []
        for k, (d, i) in enumerate(((-29, 0), (0, -1.2), (18, -1.2), *[(18 + 12 * u, -1.2 + 12 * (1 - v)) for u, v in reversed(soft(8)[:-1])])):
            l = inset(loop, i)
            loops.append(np.stack([np.full(len(l), side * (L / 2 - 30 + d)), l[:, 0], l[:, 1] + H / 2 + 8], 1) * MM)
        parts.append(loft("cap", loops, [metal]))
    parts.append(glow_bar(120, 2.4, (0, -D / 2 - 1.2, H / 2 + 8), 30))
    for o in parts:
        o.scale = (.205,) * 3
    return parts, dict(target=(0, 0, 55 * MM), width=196 * MM, pitch=12, angle=-15)


def lamp():
    """A table lamp with an opal glass shade. Its light is white, so the page can colour it."""
    metal = shell_metal()
    opal = material("opal", "#F1EEE8", 0, .22, Coat_Weight=.6, Coat_Roughness=.08, Subsurface_Weight=.25)
    shade = [(0.01, 126)] + [(52 * math.sin(t) ** (2 / 2.2), 74 + 52 * abs(math.cos(t)) ** (2 / 2.2)) for t in np.linspace(.04, math.pi / 2, 60)]
    shade += [(51.6, 71.5), (50.2, 70.2), (48.4, 70), (30, 70.6), (6, 71)]
    prof = list(reversed(shade))
    shell = turned("shade", prof, [opal])
    # The light is a skin just outside the glass, seen only in the light's own picture.
    skin = turned("light", [(r + .15, z + .1) for r, z in prof], [lamp_skin()])
    skin.lightgroup = "glow"
    stem = [(0.01, 0), (33, 0), (35.4, .4), (36, 1.6), (36, 5), (35.2, 6.6), (33, 7.4), (14, 8), (9, 9.4), (7, 12.5), (6.4, 18)]
    stem += [(6.4, 18 + 50 * i / 8) for i in range(1, 9)] + [(8, 70.4)]
    return [shell, skin, turned("stem", stem, [metal])], dict(target=(0, 0, 60 * MM), width=172 * MM, pitch=8, tinted=True)


def lamp_skin():
    m = bpy.data.materials.new("lamp light")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = .35
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = .36
    mr.inputs["To Max"].default_value = .13
    nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], e.inputs["Strength"])
    e.name = "Emission"
    nt.nodes.new("ShaderNodeOutputMaterial")
    see_through(nt)
    return m


def thermostat():
    """A ceramic plate for the wall with a dark window for the number and a copper wheel."""
    bone = grain(material("bone", "#E2DED5", 0, .38, Coat_Weight=.25, Coat_Roughness=.2), 420, .12)
    copper = grain(material("copper", "#D98A62", 1.0, .25), 700, .15, .02)
    plate = slab("plate", 84, 128, 15, 41.9, 6, [bone], lift=0, front=15)
    parts = [plate]

    def disc(name, prof, mats, z, bands=None, wave=0):
        seg = 360
        loops = []
        for k, (r, d) in enumerate(prof):
            t = np.arange(seg) / seg * 2 * math.pi
            rr = r + (wave * (.5 + .5 * np.cos(t * 48)) if 0 < k < 5 else 0)
            loops.append(np.stack([rr * np.cos(t), np.full(seg, -d), rr * np.sin(t) + z], 1) * MM)
        return loft(name, loops, mats, bands)

    glass = glass_black()
    groove = material("groove", "#0B0C0E", 0, .5)
    parts.append(disc("window", [(33.4, 15.02), (32.6, 15.1), (32.2, 15.5), (30.5, 16.2), (24, 17.2), (14, 18), (1, 18.4)], [groove, glass], 20, [0, 0, 1, 1, 1, 1]))
    parts.append(disc("wheel", [(15, 14), (15.4, 15.2), (15.4, 21), (14.9, 22.2), (13.6, 22.8), (12.6, 22.7), (12.1, 22.2), (9, 21.3), (5, 20.6), (1, 20.4)], [copper], -38, wave=-.9))
    ring = []
    seg = 256
    for k in range(17):
        q = k / 16 * 2 * math.pi
        t = np.arange(seg) / seg * 2 * math.pi
        rr = 32.7 + .55 * math.cos(q)
        ring.append(np.stack([rr * np.cos(t), np.full(seg, -15.35 - .5 * math.sin(q)), rr * np.sin(t) + 20], 1) * MM)
    halo = loft("ember", ring, [ember(16, 2.2, 5)], close_start=False, close_end=False)
    halo.lightgroup = "glow"
    parts.append(halo)
    return parts, dict(target=(0, 0, 0), width=176 * MM, pitch=0, wall=True)


THINGS = {f.__name__: f for f in (station, speaker, display, tv, soundbar, lamp, thermostat)}


# ---------------------------------------------------------------- the studio

def area(name, rig, loc, look, size, power, colour=(1, 1, 1), spread=180):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = "RECTANGLE"
    d.size, d.size_y = size
    d.energy = power
    d.color = colour
    d.spread = math.radians(spread)
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.lightgroup = rig
    o.visible_camera = False
    bpy.context.collection.objects.link(o)
    return o


def studio(look):
    s = bpy.context.scene
    vl = bpy.context.view_layer
    for r in RIGS:
        vl.lightgroups.add(name=r)
    w = bpy.data.worlds.new("room")
    w.use_nodes = True
    s.world = w
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (.93, .96, 1, 1)
    bg.inputs["Strength"].default_value = .55
    w.lightgroup = "day"
    c = look
    # Day: a high window, a long strip on the left that draws the edge, a quiet fill.
    area("day top", "day", (-1.2, -1.6, 5.2), c, (4.5, 3.2), 260)
    area("day left", "day", (-4.6, -1.4, 1.7), c, (1.1, 4.2), 150, (1, .98, .95))
    area("day right", "day", (4.4, -2.6, 1.4), c, (.7, 3.6), 46, (.92, .96, 1))
    # Night: two edges of light and a breath from above.
    area("night left", "night", (-3.9, 1.7, 1.9), c, (.5, 4.2), 190, (.80, .89, 1))
    area("night right", "night", (3.9, 1.3, 1.6), c, (.4, 4.0), 130, (.86, .92, 1))
    area("night top", "night", (-.4, .2, 4.6), c, (2.4, .8), 95, (.9, .95, 1))
    # Only lifts the front out of the dark. In glass it would show as a square, so mirrors skip it.
    area("night front", "night", (-3.2, -4.4, 2.6), c, (1.6, 1.6), 62, (.8, .88, 1)).visible_glossy = False
    bpy.ops.mesh.primitive_plane_add(size=60)
    floor = bpy.context.object
    floor.name = "floor"
    floor.data.materials.append(material("floor", (.55, .55, .55, 1), 0, .9))
    return floor


def camera(target, width, pitch, size, lens=100):
    s = bpy.context.scene
    d = bpy.data.cameras.new("cam")
    d.lens = lens
    o = bpy.data.objects.new("cam", d)
    dist = width * lens / d.sensor_width
    p = math.radians(pitch)
    t = Vector(target)
    o.location = t + Vector((0, -math.cos(p), math.sin(p))) * dist
    o.rotation_euler = (t - o.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    s.camera = o
    s.render.resolution_x = s.render.resolution_y = size


def settings(samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .012
    c.use_denoising = False
    c.max_bounces = 10
    c.glossy_bounces = 8
    c.sample_clamp_indirect = 8
    c.caustics_reflective = True
    s.render.film_transparent = True
    s.render.use_persistent_data = True
    s.render.threads_mode = "FIXED"
    s.render.threads = int(os.environ.get("STUDIO_THREADS", "6"))
    vl = bpy.context.view_layer
    vl.cycles.denoising_store_passes = True


def outputs(folder):
    """Each light group is cleaned of noise by itself and written as a float picture."""
    s = bpy.context.scene
    s.use_nodes = True
    nt = s.node_tree
    nt.nodes.clear()
    rl = nt.nodes.new("CompositorNodeRLayers")
    fo = nt.nodes.new("CompositorNodeOutputFile")
    fo.base_path = folder
    fo.format.file_format = "OPEN_EXR"
    fo.format.color_depth = "16"
    fo.format.color_mode = "RGBA"
    fo.file_slots.clear()
    for r in RIGS:
        dn = nt.nodes.new("CompositorNodeDenoise")
        nt.links.new(rl.outputs[f"Combined_{r}"], dn.inputs["Image"])
        nt.links.new(rl.outputs["Denoising Normal"], dn.inputs["Normal"])
        nt.links.new(rl.outputs["Denoising Albedo"], dn.inputs["Albedo"])
        fo.file_slots.new(r)
        nt.links.new(dn.outputs[0], fo.inputs[r])
    fo.file_slots.new("alpha")
    nt.links.new(rl.outputs["Alpha"], fo.inputs["alpha"])


def shoot(folder):
    bpy.ops.render.render()
    out = {}
    for r in (*RIGS, "alpha"):
        path = os.path.join(folder, f"{r}{bpy.context.scene.frame_current:04d}.exr")
        im = bpy.data.images.load(path)
        im.colorspace_settings.name = "Non-Color"
        w, h = im.size
        px = np.empty(w * h * im.channels, np.float32)
        im.pixels.foreach_get(px)
        px = px.reshape(h, w, im.channels)[::-1]
        out[r] = px[..., 0] if r == "alpha" else np.maximum(px[..., :3], 0)
        bpy.data.images.remove(im)
        os.remove(path)
    return out


# ---------------------------------------------------------------- from light to picture

def develop(x, exposure):
    """Exposure, a soft shoulder so highlights roll off, then the screen's curve."""
    x = x * exposure
    k = .72
    y = np.where(x < k, x, k + (1 - k) * (1 - np.exp(-(x - k) / (1 - k))))
    return np.where(y <= .0031308, y * 12.92, 1.055 * np.maximum(y, 1e-9) ** (1 / 2.4) - .055)


def write_png(path, rgba):
    """A 16-bit PNG with straight alpha, so gradients stay smooth."""
    h, w, _ = rgba.shape
    px = (np.clip(rgba, 0, 1) * 65535 + .5).astype(">u2")
    raw = np.zeros((h, 1 + w * 8), np.uint8)
    raw[:, 1:] = np.frombuffer(px.tobytes(), np.uint8).reshape(h, w * 8)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 16, 6, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(raw.tobytes(), 3)) + chunk(b"IEND", b""))


def straight(premul, alpha):
    return np.where(alpha[..., None] > 1e-4, premul / np.maximum(alpha[..., None], 1e-4), 0)


def edge_fade(size, middle, reach=(.49, .30)):
    """Light and shadow on the floor thin out in an ellipse, so no edge of the picture can show.
    `middle` is where the object stands, as a height in the picture."""
    y, x = np.mgrid[0:size, 0:size] / size
    d = np.hypot((x - .5) / reach[0], (y - middle) / np.where(y > middle, min(reach[1], .985 - middle), reach[1]))
    d = np.clip(1.25 * (1 - d), 0, 1)
    return d * d * (3 - 2 * d)


def enlarge(a, size):
    """Bilinear, for the soft light on the floor, which is rendered smaller."""
    h, w = a.shape[:2]
    y = np.clip((np.arange(size) + .5) * h / size - .5, 0, h - 1)
    x = np.clip((np.arange(size) + .5) * w / size - .5, 0, w - 1)
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    y1, x1 = np.minimum(y0 + 1, h - 1), np.minimum(x0 + 1, w - 1)
    fy, fx = (y - y0), (x - x0)
    if a.ndim == 3:
        fy, fx = fy[:, None, None], fx[None, :, None]
    else:
        fy, fx = fy[:, None], fx[None, :]
    return (a[y0][:, x0] * (1 - fy) * (1 - fx) + a[y1][:, x0] * fy * (1 - fx) + a[y0][:, x1] * (1 - fy) * fx + a[y1][:, x1] * fy * fx)


def pictures(obj, floor, empty, size, exposure, stands, tinted=False, middle=.8, reach=(.49, .30)):
    a = np.clip(obj["alpha"], 0, 1)
    out = {}
    lum = np.array([.2126, .7152, .0722])
    if stands:
        fade = edge_fade(size, middle, reach)
        shadow = 1 - np.clip((floor["day"] @ lum) / np.maximum(empty["day"] @ lum, 1e-4), 0, 1)
        shadow[empty["day"] @ lum < .02] = 0
        shadow = enlarge(shadow, size) * fade * .62
        pool = np.clip(enlarge(floor["night"] @ lum, size), 0, None) * fade
        spill = enlarge(floor["glow"], size) * fade[..., None]
    else:
        shadow = pool = np.zeros((size, size))
        spill = np.zeros((size, size, 3))
    for rig in ("day", "night"):
        ex = exposure[rig]
        base = develop(straight(obj[rig], a), ex)
        lit = develop(straight(obj[rig] + obj["glow"], a), ex)
        if rig == "day":
            under, tint = shadow, np.array([.05, .06, .09])
        else:
            under, tint = np.clip(develop(pool * .035, ex), 0, .5), np.array([.78, .86, 1])
        alpha = a + under * (1 - a)
        rgb = (base * a[..., None] + tint * (under * (1 - a))[..., None]) / np.maximum(alpha[..., None], 1e-4)
        out[rig] = np.dstack([rgb, alpha])
        if tinted:
            # White light only, as a mask that the page fills with the lamp's real colour.
            mask = develop(obj["glow"] @ lum, ex) + develop(spill @ lum * (.5 if rig == "day" else .3), ex) * (1 - a)
            out[f"{rig}-light"] = np.dstack([np.ones((size, size, 3)), np.clip(mask, 0, 1)])
            continue
        # What the object's own light adds, on itself and on the floor in front of it.
        # On a white table a pure ember red would look pink, so by day the spill is amber.
        fall = spill * np.array([.5, 1.0, 1.1]) if rig == "day" else spill * .32
        add = (lit - base) * a[..., None] + develop(fall, ex) * (1 - a[..., None])
        add = np.clip(add, 0, 1)
        ga = add.max(axis=2)
        out[f"{rig}-glow"] = np.dstack([straight(add, ga), ga])
    return out


# ---------------------------------------------------------------- the shoot

def turn(parts, degrees):
    r = math.radians(degrees)
    for o in parts:
        o.rotation_euler = (0, 0, r)


def ground(view):
    """Where the foot of the object is in the picture, and how far its light and shadow reach."""
    if view.get("wall"):
        return .5, (.5, .5)
    p = math.radians(view["pitch"])
    return .5 + view["target"][2] * math.cos(p) / view["width"], (.49, .30)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("thing")
    p.add_argument("out")
    p.add_argument("--angle", type=float, action="append")
    p.add_argument("--size", type=int, default=800)
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--name")
    p.add_argument("--turn", type=int, nargs="+", help="which of the 48 turntable positions")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts, view = THINGS[a.thing]()
    floor = studio(view["target"])
    settings(a.samples)
    stands = view.get("stands", True)
    if view.get("wall"):
        floor.rotation_euler = (math.radians(90), 0, 0)
    os.makedirs(a.out, exist_ok=True)
    tmp = os.path.join(a.out, "light")
    outputs(tmp)
    small = min(400, a.size)
    exposure = view.get("exposure", dict(day=1.0, night=1.0))
    s = bpy.context.scene
    camera(view["target"], view["width"], view["pitch"], a.size)
    empty = None
    if stands:
        for o in parts:
            o.hide_render = True
        s.render.resolution_x = s.render.resolution_y = small
        empty = shoot(tmp)
        for o in parts:
            o.hide_render = False
    else:
        floor.hide_render = True
    rest = view.get("angle", 0)
    shots = [(rest + 360 * i / 48, f"-{i:02d}") for i in a.turn] if a.turn else [(x, "") for x in a.angle or [rest]]
    for angle, tail in shots:
        turn(parts, angle)
        lit = None
        if stands:
            for o in parts:
                o.is_holdout = True
            floor.visible_camera = True
            s.cycles.samples = max(48, a.samples // 2)
            s.render.resolution_x = s.render.resolution_y = small
            lit = shoot(tmp)
            for o in parts:
                o.is_holdout = False
            floor.visible_camera = False
        s.cycles.samples = a.samples
        s.render.resolution_x = s.render.resolution_y = a.size
        obj = shoot(tmp)
        for k, px in pictures(obj, lit, empty, a.size, exposure, stands, view.get("tinted"), *ground(view)).items():
            write_png(os.path.join(a.out, f"{a.name or a.thing}-{k}{tail}.png"), px)
        print(f"DONE {a.thing} {angle}", flush=True)


main()
