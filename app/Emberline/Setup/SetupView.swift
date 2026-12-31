import SwiftUI

/// Asks once where the home is.
struct SetupView: View {
    var done: (URL) -> Void

    @State private var typed = ""
    @State private var problem = ""
    @State private var looking = false
    @FocusState private var focused

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                Text("Where is your home?")
                    .font(.largeTitle.weight(.medium))
                    .tracking(-1)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(.ink)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.top, 40)
                StationView(ember: looking ? 0.8 : 0.3, width: 320)
                Text("Type the address where you open Emberline in the browser. This device has to be on your Tailscale network.")
                    .font(.subheadline)
                    .foregroundStyle(.quiet)
                    .multilineTextAlignment(.center)
                TextField("home.example.ts.net", text: $typed)
                    .keyboardType(.URL)
                    .textContentType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.go)
                    .focused($focused)
                    .onSubmit(look)
                    .padding(.horizontal, 16)
                    .frame(minHeight: 52)
                    .background(.track, in: .rect(cornerRadius: 12))
                    .padding(.top, 24)
                if !problem.isEmpty { Text(problem).font(.footnote).foregroundStyle(.down).multilineTextAlignment(.center).padding(.top, 12) }
                Button(looking ? "Looking for your home" : "Connect", action: look)
                    .buttonStyle(MainAction())
                    .disabled(address == nil || looking)
                    .opacity(address == nil ? 0.45 : 1)
                    .padding(.top, 20)
            }
            .padding(.horizontal, 24)
            .frame(maxWidth: 440)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(.ground)
    }

    /// A bare name means an encrypted connection. Anything else is only for this machine itself.
    private var address: URL? {
        let text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, let url = URL(string: text.contains("://") ? text : "https://\(text)"), let host = url.host(), !host.isEmpty else { return nil }
        guard url.scheme == "https" || host == "localhost" else { return nil }
        return URL(string: "\(url.scheme ?? "https")://\(host)\(url.port.map { ":\($0)" } ?? "")")
    }

    private func look() {
        guard let address, !looking else { return }
        focused = false
        looking = true
        problem = ""
        Task {
            defer { looking = false }
            var request = URLRequest(url: address.appending(path: "api/home"))
            request.timeoutInterval = 12
            do {
                let (_, answer) = try await URLSession.shared.data(for: request)
                switch (answer as? HTTPURLResponse)?.statusCode {
                case 200: done(address)
                case 403: problem = "Emberline is there, but this account may not control it."
                default: problem = "Something answered, but it is not Emberline."
                }
            } catch {
                problem = "Nothing answered there. Check the address, and that Tailscale is on."
            }
        }
    }
}
