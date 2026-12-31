import Foundation
import Observation

/// Keeps the connection to the home while somebody looks at it, and carries messages between the
/// server and `face`.
@MainActor @Observable
final class HomeStore {
    private(set) var screen: Face.Screen?
    /// The open card, as `face` tells it. The last one stays while it slides away.
    private(set) var card = Face.Card()
    var sheet: Sheet? { didSet { if sheet != oldValue { tellCard() } } }
    var showsLyrics = false { didSet { if showsLyrics != oldValue { tellCard() } } }
    let address: URL

    @ObservationIgnored private let face = Face()
    @ObservationIgnored private var listening: Task<Void, Never>?
    @ObservationIgnored private var timer: Task<Void, Never>?
    @ObservationIgnored private let session: URLSession

    init(address: URL) {
        self.address = address
        let how = URLSessionConfiguration.ephemeral
        how.timeoutIntervalForRequest = 45
        how.waitsForConnectivity = false
        session = URLSession(configuration: how)
        screen = face.screen()
    }

    /// Nothing is sent to an app that nobody sees. It reads everything afresh when it is seen again.
    func start() {
        guard listening == nil else { return }
        listening = Task { await listen() }
    }

    func stop() {
        listening?.cancel()
        listening = nil
    }

    func ask(_ order: Face.Order) {
        let posts = face.ask(order)
        show()
        for post in posts { Task { await send(post) } }
    }

    /// Reads again what could not be read.
    func again() {
        face.again()
        show()
    }

    private func tellCard() {
        face.open(sheet?.card(lyrics: showsLyrics) ?? Face.Open())
        show()
    }

    // MARK: - The connection

    private func listen() async {
        var tries = 0
        while !Task.isCancelled {
            do {
                try await hear { tries = 0 }
                continue
            } catch {
                if Task.isCancelled { return }
                face.lost(status: (error as? Refused)?.status ?? 0)
                show()
            }
            try? await Task.sleep(for: .seconds(min(30, 1 << min(tries, 5))))
            tries += 1
        }
    }

    /// Reads everything once and then follows what changes, until the connection ends.
    private func hear(_ connected: () -> Void) async throws {
        let (all, answer) = try await session.data(from: address.appending(path: "api/home"))
        if let status = (answer as? HTTPURLResponse)?.statusCode, status != 200 { throw Refused(status: status) }
        face.take(all, fresh: true)
        show()
        connected()
        let seq = try JSONDecoder().decode(Seq.self, from: all).seq
        let (stream, _) = try await session.bytes(from: address.appending(path: "api/changes/\(seq)"))
        var event = ""
        for try await line in stream.lines {
            if line.hasPrefix("event:") {
                event = line.dropFirst(6).trimmingCharacters(in: .whitespaces)
                if event == "reload" { return }
            } else if line.hasPrefix("data:"), event == "change" {
                face.take(Data(line.dropFirst(5).utf8), fresh: false)
                show()
            }
        }
        throw URLError(.networkConnectionLost)
    }

    private struct Refused: Error { var status: Int }
    private struct Seq: Decodable { var seq: Int }

    private func send(_ post: Face.Post) async {
        var request = URLRequest(url: address.appending(path: post.path))
        request.httpMethod = "POST"
        request.timeoutInterval = 10
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("1", forHTTPHeaderField: "X-Emberline")
        request.httpBody = Data(post.body.utf8)
        do {
            let (said, answer) = try await session.data(for: request)
            face.answered(post, status: (answer as? HTTPURLResponse)?.statusCode ?? 0, said: String(decoding: said, as: UTF8.self))
        } catch {
            face.answered(post, status: 0, said: "")
        }
        show()
    }

    private func fetch(_ read: Face.Read) async {
        let answer = try? await session.data(from: address.appending(path: read.path))
        face.got(read, status: (answer?.1 as? HTTPURLResponse)?.statusCode ?? 0, body: answer?.0 ?? Data())
        show()
    }

    private func show() {
        let next = face.screen()
        if next != screen { screen = next }
        if sheet != nil, let now = face.card(), now != card { card = now }
        for read in face.reads() { Task { await fetch(read) } }
        timer?.cancel()
        guard let pause = face.wait() else { return }
        timer = Task { [weak self] in
            try? await Task.sleep(for: pause)
            guard !Task.isCancelled else { return }
            self?.show()
        }
    }
}
