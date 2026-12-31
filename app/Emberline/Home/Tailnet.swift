import Foundation

/// Whether Tailscale is on, seen from this device alone.
enum Tailnet {
    /// Tailscale gives every device an address in 100.64.0.0/10 on a tunnel. Some mobile networks use the
    /// same range, but never on a tunnel.
    static var isOn: Bool {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0 else { return true }
        defer { freeifaddrs(first) }
        var next = first
        while let one = next?.pointee {
            next = one.ifa_next
            guard let place = one.ifa_addr, place.pointee.sa_family == UInt8(AF_INET), String(cString: one.ifa_name).hasPrefix("utun") else { continue }
            let number = place.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { UInt32(bigEndian: $0.pointee.sin_addr.s_addr) }
            if number >> 22 == 0x6440_0000 >> 22 { return true }
        }
        return false
    }

    /// The home is only there through Tailscale, and that is off.
    static func isMissing(for home: URL) -> Bool { home.host()?.hasSuffix(".ts.net") == true && !isOn }

    static let app = URL(string: "tailscale://")!
}
