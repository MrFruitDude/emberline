import Foundation
import Network
import Observation
import WidgetKit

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
    @ObservationIgnored private var network = NWPathMonitor()
    /// It waits before it tries again. A network that comes back ends that.
    @ObservationIgnored private var pause: Task<Void, Never>?
    @ObservationIgnored private var way: String?
    /// The home is only there through Tailscale, and that is off.
    private(set) var needsTailscale = false
    /// For the checks: how long ago the last change happened when it was on the screen, in ms.
    private(set) var lateness: Int?

    init(address: URL) {
        self.address = address
        let how = URLSessionConfiguration.ephemeral
        how.timeoutIntervalForRequest = 45
        how.waitsForConnectivity = false
        session = URLSession(configuration: how)
        if let last = LastHome.read() { face.remember(last) }
        screen = face.screen()
    }

    /// Nothing is sent to an app that nobody sees. It reads everything afresh when it is seen again.
    func start() {
        guard listening == nil else { return }
        listening = Task { await listen() }
        // One that was stopped cannot start again.
        network = NWPathMonitor()
        network.pathUpdateHandler = { [weak self] path in
            guard path.status == .satisfied else { return }
            let way = path.availableInterfaces.map(\.name).joined(separator: " ")
            Task { @MainActor in self?.heard(way) }
        }
        network.start(queue: .main)
    }

    /// A network that is back, or another one. The old connection may hang without saying so.
    private func heard(_ way: String) {
        defer { self.way = way }
        guard listening != nil, let old = self.way else { return }
        if old != way {
            listening?.cancel()
            listening = Task { await listen() }
        }
        pause?.cancel()
    }

    func stop() {
        listening?.cancel()
        listening = nil
        pause?.cancel()
        network.cancel()
        way = nil
        // Widgets and controls ask for themselves when they are drawn again.
        WidgetCenter.shared.reloadAllTimelines()
        ControlCenter.shared.reloadAllControls()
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
                needsTailscale = Tailnet.isMissing(for: address)
                face.lost(status: (error as? Refused)?.status ?? 0)
                show()
            }
            let wait = Duration.seconds(min(30, 1 << min(tries, 5)))
            pause = Task { try? await Task.sleep(for: wait) }
            await pause?.value
            tries += 1
        }
    }

    /// Reads everything once and then follows what changes, until the connection ends.
    private func hear(_ connected: () -> Void) async throws {
        let (all, answer) = try await session.data(from: address.appending(path: "api/home"))
        if let status = (answer as? HTTPURLResponse)?.statusCode, status != 200 { throw Refused(status: status) }
        face.take(all, fresh: true)
        needsTailscale = false
        show()
        connected()
        LastHome.keep(all)
        let seq = try JSONDecoder().decode(Seq.self, from: all).seq
        let (stream, _) = try await session.bytes(from: address.appending(path: "api/changes/\(seq)"))
        var event = ""
        for try await line in stream.lines {
            if line.hasPrefix("event:") {
                event = line.dropFirst(6).trimmingCharacters(in: .whitespaces)
                if event == "reload" { return }
            } else if line.hasPrefix("data:"), event == "change" {
                let news = Data(line.dropFirst(5).utf8)
                face.take(news, fresh: false)
                show()
                if Measure.wanted { lateness = Measure.lateness(of: news) }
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
        let song = next?.music?.song
        if song != screen?.music?.song, next?.link == "up" { Task { await LockScreen.show(song) } }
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
