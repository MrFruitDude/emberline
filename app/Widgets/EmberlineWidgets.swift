import SwiftUI
import WidgetKit

@main
struct EmberlineWidgets: WidgetBundle {
    var body: some Widget {
        NowWidget()
        LightsWidget()
        PlayPauseControl()
        LightControl()
        LightsOffControl()
        NowActivity()
    }
}
