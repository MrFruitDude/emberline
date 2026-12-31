import Foundation

/// Asks the home one thing, for Siri, Shortcuts and widgets, without keeping a connection.
@MainActor
struct HomeOnce {
    let address: URL
    private let face = Face()
    private let session: URLSession

    enum Problem: Error, CustomLocalizedStringResourceConvertible {
        case noHome, noAnswer
        case said(String)

        var localizedStringResource: LocalizedStringResource {
            switch self {
            case .noHome: "Open Emberline once and say where your home is."
            case .noAnswer: "Your home did not answer. Check that Tailscale is on."
            case .said(let why): "\(why)"
            }
        }
    }

    init() throws {
        guard let address = HomeAddress.current else { throw Problem.noHome }
        self.address = address
        let how = URLSessionConfiguration.ephemeral
        how.timeoutIntervalForRequest = 10
        session = URLSession(configuration: how)
    }

    /// The first screen as it is now.
    func look() async throws -> Face.Screen {
        guard let (all, answer) = try? await session.data(for: request("api/home")), (answer as? HTTPURLResponse)?.statusCode == 200 else { throw Problem.noAnswer }
        face.take(all, fresh: true)
        guard let screen = face.screen() else { throw Problem.noAnswer }
        return screen
    }

    /// Asks, and waits until the server has taken it. What it answers is how the home will be.
    @discardableResult
    func ask(_ order: Face.Order) async throws -> Face.Screen {
        _ = try await look()
        for post in face.ask(order) {
            var request = request(post.path)
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("1", forHTTPHeaderField: "X-Emberline")
            request.httpBody = Data(post.body.utf8)
            let answer = try? await session.data(for: request)
            face.answered(post, status: (answer?.1 as? HTTPURLResponse)?.statusCode ?? 0, said: String(decoding: answer?.0 ?? Data(), as: UTF8.self))
        }
        guard let screen = face.screen() else { throw Problem.noAnswer }
        if screen.notice.hasPrefix("That did not work") || screen.notice.hasPrefix("The server") || screen.notice.contains("out of reach") { throw Problem.said(screen.notice) }
        return screen
    }

    /// Waits until the music has done what it was asked, and tells the Lock Screen.
    func settle() async {
        try? await Task.sleep(for: .milliseconds(600))
        if let screen = try? await look() { await LockScreen.show(screen.music?.song) }
    }

    /// No person looks at the home now, so no speaker has to get ready for music.
    private func request(_ path: String) -> URLRequest {
        var request = URLRequest(url: address.appending(path: path))
        request.setValue("1", forHTTPHeaderField: "X-Emberline-Quiet")
        return request
    }
}
