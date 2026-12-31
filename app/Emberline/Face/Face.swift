import Foundation

/// The home as `face` knows it. `face` is written in Blood and does no I/O: news goes in, the first
/// screen and messages for the server come out.
@MainActor
final class Face {
    private let home: UInt64
    private let decoder = JSONDecoder()
    private let encoder = JSONEncoder()

    init() {
        home = face_open()
        tell(1, Self.shifts())
    }

    isolated deinit { face_close(home) }

    /// Everything there is, and later what changed.
    func take(_ news: Data, fresh: Bool) { call(fresh ? 2 : 3, news) }

    /// The home as it was last time, until it answers.
    func remember(_ news: Data) { call(14, news) }

    func ask(_ order: Order) -> [Post] { tell(4, order).flatMap { try? decoder.decode([Post].self, from: $0) } ?? [] }

    func answered(_ post: Post, status: Int, said: String) { tell(5, Answer(order: post.order, status: status, said: said)) }

    func screen() -> Screen? {
        guard let said = call(6, Data()) else { return nil }
        return try? decoder.decode(Screen.self, from: said)
    }

    /// Says which card is open.
    func open(_ card: Open) { tell(9, card) }

    /// The open card, as it is now.
    func card() -> Card? { call(10, Data()).flatMap { try? decoder.decode(Card.self, from: $0) } }

    /// What has to be read from the server now. Each is told once.
    func reads() -> [Read] { call(11, Data()).flatMap { try? decoder.decode([Read].self, from: $0) } ?? [] }

    func got(_ read: Read, status: Int, body: Data) {
        tell(12, Got(name: read.name, status: status, body: String(decoding: body, as: UTF8.self)))
    }

    /// Reads again what failed.
    func again() { call(13, Data()) }

    /// Lets go of what is over. Answers how long until it has to be called again.
    func wait() -> Duration? {
        guard let said = call(7, Data()), let at = Int(String(decoding: said, as: UTF8.self)), at > 0 else { return nil }
        return .milliseconds(max(0, at - Self.now))
    }

    /// `status` is what the server answered, or 0 when it did not.
    func lost(status: Int) { call(8, Data("\(status)".utf8)) }

    private struct Got: Encodable { var name: String, status: Int, body: String }
    private struct Answer: Encodable { var order: Int, status: Int, said: String }

    private static var now: Int { Int(Date.now.timeIntervalSince1970 * 1000) }

    @discardableResult
    private func tell(_ what: UInt32, _ value: some Encodable) -> Data? {
        guard let said = try? encoder.encode(value) else { return nil }
        return call(what, said)
    }

    @discardableResult
    private func call(_ what: UInt32, _ said: Data) -> Data? {
        let length = said.withUnsafeBytes { bytes in
            face_do(home, what, bytes.bindMemory(to: UInt8.self).baseAddress, bytes.count, Int64(Self.now))
        }
        guard length >= 0 else { return nil }
        var out = Data(count: Int(length))
        if length > 0 {
            _ = out.withUnsafeMutableBytes { face_read(home, $0.bindMemory(to: UInt8.self).baseAddress, $0.count) }
        }
        return out
    }

    /// When the clocks change, from a year ago until a year from now.
    private static func shifts() -> [Shift] {
        let zone = TimeZone.current
        var at = Date.now.addingTimeInterval(-400 * 86400)
        var out = [Shift(fromMs: 0, minutes: zone.secondsFromGMT(for: at) / 60)]
        while let next = zone.nextDaylightSavingTimeTransition(after: at), next < Date.now.addingTimeInterval(400 * 86400) {
            out.append(Shift(fromMs: Int(next.timeIntervalSince1970 * 1000), minutes: zone.secondsFromGMT(for: next) / 60))
            at = next
        }
        return out
    }
}
