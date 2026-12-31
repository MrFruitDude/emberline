import SwiftUI

@main
struct EmberlineApp: App {
    init() {
        if Measure.wanted { Measure.ownStart = Measure.sinceStart() }
        // For the check of the first start.
        guard UserDefaults.standard.bool(forKey: "forget") else { return }
        UserDefaults.standard.removeObject(forKey: "address")
        LastHome.forget()
    }

    var body: some Scene {
        WindowGroup { RootView() }
    }
}
