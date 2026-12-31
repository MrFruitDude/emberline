import SwiftUI

extension Color {
    /// `#rrggbb`, as `face` writes colours.
    init(hex: String) {
        let n = UInt32(hex.dropFirst(), radix: 16) ?? 0xFFCE8A
        self.init(red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }
}
