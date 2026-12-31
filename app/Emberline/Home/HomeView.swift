import SwiftUI

/// The first screen.
struct HomeView: View {
    @Bindable var store: HomeStore
    var change: () -> Void

    var body: some View {
        ScrollView {
            if let screen = store.screen {
                VStack(spacing: Look.gap) {
                    HeaderView(screen: screen, store: store)
                    if screen.known {
                        Group {
                            if let music = screen.music { MusicSection(music: music, store: store) }
                            if let lights = screen.lights { LightsSection(lights: lights, store: store) }
                            if let heating = screen.heating { HeatingSection(heating: heating, store: store) }
                            if !screen.sensors.isEmpty { SensorsSection(sensors: screen.sensors) }
                            if let weather = screen.weather { WeatherSection(weather: weather, store: store) }
                            HouseSection(links: screen.house, store: store)
                        }
                        // What is only remembered can be looked at, and nothing more. A short wait shows nothing.
                        .disabled(screen.link != "up")
                        .opacity(screen.link == "up" ? 1 : 0.5)
                        .animation(.easeInOut.delay(screen.link == "up" ? 0 : 0.6), value: screen.link)
                    }
                    if screen.known || screen.link == "down" { ThisAppSection(store: store, change: change) }
                }
                .padding(.horizontal, Look.edge)
                .padding(.bottom, Look.gap)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
            }
        }
        .background(.ground)
        .overlay(alignment: .bottom) { NoticeView(notice: store.sheet == nil ? store.screen?.notice ?? "" : "", needsTailscale: store.needsTailscale) }
        .sheet(item: $store.sheet) { sheet in
            SheetView(sheet: sheet, store: store)
                .overlay(alignment: .bottom) { NoticeView(notice: store.screen?.notice ?? "", needsTailscale: store.needsTailscale) }
        }
    }
}
