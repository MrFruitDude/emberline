import SwiftUI

/// The dot beside a state.
enum Tone {
    case up, down, rest

    var colour: Color {
        switch self {
        case .up: .up
        case .down: .down
        case .rest: .quiet.opacity(0.45)
        }
    }
}
