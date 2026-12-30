"""A stand-in Hue bridge for rehearsing the connection: fake_bridge.py PORT CERT KEY.

Its one lamp starts on. Each change stream sends one "off" after a second, split across two chunks.
The first stream then drops, so the server has to reconnect and read everything again.
"""
import http.server, json, ssl, sys, time

streams = 0


class Bridge(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def chunk(self, data):
        self.wfile.write(b"%x\r\n%s\r\n" % (len(data), data))
        self.wfile.flush()

    def start(self, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()

    def do_GET(self):
        global streams
        self.close_connection = True
        if self.headers.get("hue-application-key") != "rehearsal-key":
            self.send_error(403)
        elif self.path == "/clip/v2/resource":
            lamp = {"id": "l1", "type": "light", "metadata": {"name": "Lamp"}, "on": {"on": True}, "dimming": {"brightness": 40.0}}
            body = json.dumps({"errors": [], "data": [lamp]}).encode()
            self.start("application/json")
            self.chunk(body[:50])
            self.chunk(body[50:])
            self.wfile.write(b"0\r\n\r\n")
        else:
            streams += 1
            self.start("text/event-stream")
            self.chunk(b": hi\n\n")
            time.sleep(1)
            event = b'id: 1:0\ndata: [{"type":"update","data":[{"id":"l1","type":"light","on":{"on":false}}]}]\n\n'
            self.chunk(event[:30])
            self.chunk(event[30:])
            time.sleep(1 if streams == 1 else 60)


server = http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), Bridge)
server.daemon_threads = True
tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
tls.maximum_version = ssl.TLSVersion.TLSv1_2
tls.load_cert_chain(sys.argv[2], sys.argv[3])
server.socket = tls.wrap_socket(server.socket, server_side=True)
server.serve_forever()
