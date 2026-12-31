import SwiftUI

/// Says for a moment what did not work.
struct NoticeView: View {
    var notice: String

    var body: some View {
        ZStack {
            if !notice.isEmpty {
                Text(notice)
                    .font(.subheadline)
                    .foregroundStyle(.ink)
                    .padding(.horizontal, 20)
                    .padding(.vertical, 14)
                    .background(.regularMaterial, in: .rect(cornerRadius: Look.card))
                    .overlay { RoundedRectangle(cornerRadius: Look.card).strokeBorder(.ring) }
                    .padding(Look.edge)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(Look.touch, value: notice)
        .onChange(of: notice) { if !notice.isEmpty { AccessibilityNotification.Announcement(notice).post() } }
    }
}
