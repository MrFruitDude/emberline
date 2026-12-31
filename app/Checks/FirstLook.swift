import XCTest

/// Uses the app like a person would, with the made-up home of `web/studio/preview.mjs`.
@MainActor
final class FirstLook: XCTestCase {
    private var home: String { ProcessInfo.processInfo.environment["HOME_ADDRESS"] ?? "http://localhost:8150" }

    private func open(_ more: [String] = [], page: Bool = false) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = ["-address", home, "-page", page ? "YES" : "NO"] + more
        app.launch()
        return app
    }

    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func scroll(_ app: XCUIApplication, to thing: XCUIElement) {
        for _ in 0..<14 where !thing.isHittable { app.swipeUp(velocity: .slow) }
        XCTAssertTrue(thing.isHittable)
    }

    func testFirstScreen() {
        let app = open()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        sleep(1)
        picture("home-1")
        for n in 2...6 { app.swipeUp(velocity: .slow); sleep(1); picture("home-\(n)") }
    }

    func testLampAnswersAtOnce() {
        let app = open()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        let lamp = app.descendants(matching: .any)["lamp-lamp0"].firstMatch
        scroll(app, to: lamp)
        let before = lamp.value as? String
        lamp.tap()
        XCTAssertNotEqual(lamp.value as? String, before)
        lamp.tap()
        app.buttons["more-lamp0"].tap()
        XCTAssertTrue(app.otherElements["Brightness"].waitForExistence(timeout: 5))
        sleep(1)
        picture("lamp")
    }

    func testCards() {
        let app = open()
        let music = app.buttons["open-music"]
        XCTAssertTrue(music.waitForExistence(timeout: 10))
        scroll(app, to: music)
        music.tap()
        XCTAssertTrue(app.buttons["Lyrics"].waitForExistence(timeout: 5))
        sleep(1)
        picture("now")
        let heart = app.buttons["Favourite"]
        XCTAssertTrue(heart.exists)
        let before = heart.isSelected
        heart.tap()
        XCTAssertNotEqual(heart.isSelected, before)
        app.buttons["Lyrics"].tap()
        sleep(2)
        picture("lyrics")
        app.buttons["Queue"].tap()
        sleep(1)
        picture("queue")
        app.buttons["Rooms"].tap()
        sleep(1)
        picture("rooms")
        app.buttons["Close"].tap()
        let heater = app.buttons["heat-2"]
        scroll(app, to: heater)
        heater.tap()
        XCTAssertTrue(app.buttons["Raise"].waitForExistence(timeout: 5))
        app.buttons["Raise"].tap()
        sleep(1)
        picture("thermostat")
    }

    /// The cards that the page draws open by themselves, and close the app's card with theirs.
    func testCardsOfThePage() {
        let app = open()
        for row in ["shopping", "rules"] {
            let link = app.buttons[row]
            XCTAssertTrue(link.waitForExistence(timeout: 10))
            scroll(app, to: link)
            link.tap()
            let close = app.webViews.buttons["Close"].firstMatch
            // The first web view of a simulator takes long to start.
            XCTAssertTrue(close.waitForExistence(timeout: 60))
            sleep(1)
            picture("page-\(row)")
            close.tap()
            XCTAssertTrue(link.waitForExistence(timeout: 5))
        }
    }

    func testDark() {
        XCUIDevice.shared.appearance = .dark
        sleep(2)
        defer { XCUIDevice.shared.appearance = .light }
        let app = open()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        sleep(1)
        picture("dark-1")
        for n in 2...4 { app.swipeUp(velocity: .slow); sleep(1); picture("dark-\(n)") }
    }

    /// The station turns with a finger that moves sideways, and lets the screen scroll otherwise.
    func testStationTurns() {
        let app = open()
        let station = app.otherElements["The Emberline station"]
        XCTAssertTrue(station.waitForExistence(timeout: 10))
        let before = station.value as? String
        station.swipeLeft(velocity: .slow)
        sleep(2)
        XCTAssertNotEqual(station.value as? String, before)
        picture("turned")
        let place = station.frame.minY
        station.swipeUp()
        XCTAssertLessThan(station.exists ? station.frame.minY : -1, place)
    }

    /// The link of the home's own `/app` fills in the address, and one touch is left.
    func testFirstStart() {
        let app = XCUIApplication()
        app.launchArguments = ["-forget", "YES"]
        app.launch()
        XCTAssertTrue(app.textFields.firstMatch.waitForExistence(timeout: 10))
        picture("first-start")
        app.open(URL(string: "emberline://connect?home=\(home.addingPercentEncoding(withAllowedCharacters: .alphanumerics)!)")!)
        XCTAssertTrue(app.buttons["Connect"].waitForExistence(timeout: 10))
        XCTAssertEqual(app.textFields.firstMatch.value as? String, home)
        app.buttons["Connect"].tap()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 15))
        app.terminate()
    }

    /// Somebody else switches a lamp. How long until it is on this screen, by the clock of the home?
    func testChangesFromOutside() async throws {
        let app = open(["-measure", "YES"])
        let told = app.staticTexts["started"]
        XCTAssertTrue(told.waitForExistence(timeout: 15))
        var all: [String] = []
        for n in 0..<10 {
            var order = URLRequest(url: URL(string: "\(home)/api/hue/light/lamp4")!)
            order.httpMethod = "POST"
            order.setValue("1", forHTTPHeaderField: "X-Emberline")
            order.setValue("application/json", forHTTPHeaderField: "Content-Type")
            order.httpBody = Data("{\"on\":\(n % 2 == 1)}".utf8)
            _ = try await URLSession.shared.data(for: order)
            try await Task.sleep(for: .seconds(1))
            all.append(told.label.components(separatedBy: " ").last ?? "?")
        }
        let lateness = XCTAttachment(string: all.joined(separator: " "))
        lateness.name = "lateness"
        lateness.lifetime = .keepAlways
        add(lateness)
    }

    /// The music goes on in the Dynamic Island when somebody leaves the app.
    func testLockScreen() {
        let app = open()
        XCTAssertTrue(app.buttons["Next"].waitForExistence(timeout: 10))
        // A song that has just begun.
        app.buttons["Next"].firstMatch.tap()
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(3)
        picture("island")
    }

    func testLargeText() {
        let app = open(["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXL"])
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        sleep(1)
        picture("large-1")
        for n in 2...4 { app.swipeUp(); sleep(1); picture("large-\(n)") }
    }

    func testAccessibility() throws {
        let app = open()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        try app.performAccessibilityAudit(for: [.sufficientElementDescription, .hitRegion, .trait, .contrast]) { issue in
            // White on the ember has 4.7 to 1. The audit counts the light rim of the button too.
            issue.auditType == .contrast && issue.element?.identifier == "main-action"
        }
    }

    /// Hands over every text of the first screen, as VoiceOver would read it. `app/same.mjs` compares
    /// it with the page.
    func testWords() throws {
        let app = open()
        XCTAssertTrue(app.buttons["main-action"].waitForExistence(timeout: 10))
        sleep(2)
        var words: [String] = []
        // Rows far below are only made when they come near.
        func read(_ thing: XCUIElementSnapshot) {
            for text in [thing.label, thing.value as? String ?? ""] where !text.isEmpty { words.append(text) }
            thing.children.forEach(read)
        }
        for _ in 0..<7 {
            try read(app.snapshot())
            app.swipeUp()
            sleep(1)
        }
        let all = XCTAttachment(data: Data(words.joined(separator: "\n").utf8), uniformTypeIdentifier: "public.plain-text")
        all.name = "words"
        all.lifetime = .keepAlways
        add(all)
    }

    // MARK: - Measuring

    func testPage() {
        let app = open(page: true)
        XCTAssertTrue(app.webViews.buttons.firstMatch.waitForExistence(timeout: 60))
        picture("page")
    }

    /// Nothing happens here, so whoever measures from outside sees what the app costs at rest.
    func testRest() {
        _ = open()
        sleep(40)
    }

    func testRestOfPage() {
        _ = open(page: true)
        sleep(40)
    }

    /// From the start of the program until the home is known and drawn, as the app itself counts it.
    func testStart() { measureStart(page: false) }
    func testStartOfPage() { measureStart(page: true) }

    private func measureStart(page: Bool) {
        var all: [String] = []
        for _ in 0..<8 {
            let app = open(["-measure", "YES"], page: page)
            let started = app.staticTexts["started"]
            XCTAssertTrue(started.waitForExistence(timeout: 60))
            all.append(started.label.components(separatedBy: " ").first ?? "?")
            app.terminate()
        }
        let told = XCTAttachment(string: all.joined(separator: " "))
        told.name = page ? "started-page" : "started-app"
        told.lifetime = .keepAlways
        add(told)
    }
}
