import Foundation

/// Lets a finger that moves ask for something at most every 300 ms, and always for the last thing.
@MainActor
final class Slow {
    private var last = ContinuousClock.now - .seconds(1)
    private var waiting: (() -> Void)?
    private var timer: Task<Void, Never>?

    func call(_ action: @escaping () -> Void) {
        waiting = action
        guard timer == nil else { return }
        let pause = .milliseconds(300) - (ContinuousClock.now - last)
        if pause <= .zero { return finish() }
        timer = Task { [weak self] in
            try? await Task.sleep(for: pause)
            guard !Task.isCancelled else { return }
            self?.finish()
        }
    }

    func finish() {
        timer?.cancel()
        timer = nil
        guard let action = waiting else { return }
        waiting = nil
        last = .now
        action()
    }
}
