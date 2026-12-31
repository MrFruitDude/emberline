import SwiftUI

/// Asks once where the home is.
struct SetupView: View {
    /// From the link that the home itself shows at `/app`, or the address used until now.
    var offered = ""
    var done: (URL) -> Void

    @State private var typed = ""
    @State private var problem = ""
    @State private var looking = false
    @FocusState private var focused
    @Environment(\.openURL) private var openURL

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
                Text("Open Emberline in this phone's browser with /app at the end of its address, and touch the link there. Or enter the address here.")
                    .font(.subheadline)
                    .foregroundStyle(.quiet)
                    .multilineTextAlignment(.center)
                if !Tailnet.isOn {
                    Button("Tailscale is off. Turn it on first") { openURL(Tailnet.app) }
                        .font(.subheadline.weight(.medium))
                        .tint(.ember)
                        .padding(.top, 16)
                }
                HStack(spacing: 8) {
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
                    PasteButton(payloadType: String.self) { texts in
                        typed = texts.first ?? typed
                    }
                    .labelStyle(.iconOnly)
                    .tint(.ink)
                }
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
        .onChange(of: offered, initial: true) {
            guard !offered.isEmpty else { return }
            typed = offered
        }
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
                problem = Tailnet.isMissing(for: address) ? "Tailscale is off. Turn it on and try again." : "Nothing answered there. Check the address."
            }
        }
    }
}
