// Written by `face.types` from `face`. Change it there.

extension Face {
    /// From this moment on, local time is this far ahead of UTC.
    nonisolated struct Shift: Codable, Hashable, Sendable {
        var fromMs: Int
        var minutes: Int

        enum CodingKeys: String, CodingKey {
            case fromMs = "from_ms"
            case minutes
        }
    }

    nonisolated struct Sent: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String?
        var on: Bool?
        var number: Double?
        var text: String?
    }

    nonisolated struct News: Codable, Hashable, Sendable {
        var seq: Int
        var items: [Sent]
    }

    /// `name` goes back with the answer.
    nonisolated struct Read: Codable, Hashable, Sendable {
        var name: String
        var path: String
    }

    /// The card that is open: `now`, `lamp`, `room`, `speaker` or `thermostat`, or nothing.
    nonisolated struct Open: Codable, Hashable, Sendable, Identifiable {
        var card: String = ""
        var id: String = ""
        var lyrics: Bool = false
    }

    nonisolated struct Hour: Codable, Hashable, Sendable {
        var time: String
        var temperature: Double
        var symbol: String
        var rain: Double?
    }

    nonisolated struct ListLine: Codable, Hashable, Sendable, Identifiable {
        var id: Int
        var name: String
        var done: Bool
    }

    nonisolated struct ShoppingAnswer: Codable, Hashable, Sendable {
        var items: [ListLine]
    }

    nonisolated struct Station: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
    }

    nonisolated struct RadioAnswer: Codable, Hashable, Sendable {
        var stations: [Station]
    }

    nonisolated struct Item: Codable, Hashable, Sendable {
        var uri: String
        var kind: String
        var title: String
        var artists: String = ""
        var art: String = ""
        var favourite: Bool = false
    }

    nonisolated struct QueueLine: Codable, Hashable, Sendable, Identifiable {
        var id: Int
        var item: Item
        var radio: Bool = false
    }

    /// A song that the Spotify app plays next. `key` goes to it.
    nonisolated struct AppLine: Codable, Hashable, Sendable {
        var key: String
        var item: Item
    }

    nonisolated struct AppQueue: Codable, Hashable, Sendable {
        var list: String = ""
        var rows: [AppLine]
    }

    nonisolated struct QueueAnswer: Codable, Hashable, Sendable {
        var rows: [QueueLine]
        var now: Int
        var endless: String = ""
        var spotify: AppQueue?
    }

    nonisolated struct Line: Codable, Hashable, Sendable {
        var at: Double
        var text: String
    }

    nonisolated struct LyricsAnswer: Codable, Hashable, Sendable {
        var state: String
        var timed: Bool = false
        var instrumental: Bool = false
        var lines: [Line]
        var source: String = ""
    }

    nonisolated struct Lamp: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        /// Missing while it is out of reach.
        var on: Bool?
        var level: Double?
        var state: String
        var colour: String
        /// How strongly its picture glows, from 0 to 1. Even a dimmed lamp is plainly on.
        var glow: Double
        /// It stands for every lamp in a room.
        var group: Bool
        var hasColour: Bool
        var hasWarmth: Bool

        enum CodingKeys: String, CodingKey {
            case id
            case name
            case on
            case level
            case state
            case colour
            case glow
            case group
            case hasColour = "has_colour"
            case hasWarmth = "has_warmth"
        }
    }

    nonisolated struct Scene: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        var on: Bool
    }

    nonisolated struct Sensor: Codable, Hashable, Sendable, Identifiable {
        /// The device's name, which also joins what it measures.
        var id: String
        var name: String
        var state: String
        var reachable: Bool
        var moves: Bool
    }

    nonisolated struct Speaker: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        /// `speaker`, `display`, `tv` or `soundbar`.
        var kind: String
        var chosen: Bool
        var connected: Bool
        var volume: Double?
        /// Music is coming out of it now.
        var playing: Bool
        var state: String
    }

    nonisolated struct Group: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        var rooms: [String]
        var chosen: Bool
    }

    nonisolated struct Song: Codable, Hashable, Sendable {
        /// Empty while nothing is playing or paused.
        var title: String
        var about: String
        /// The line under the title on the first screen, which also says when it is paused.
        var line: String
        var artists: String
        var art: String
        var source: String
        var playing: Bool
        var length: Double
        /// When it began, so the place in it needs no messages.
        var startedMs: Double
        var position: Double
        var canSeek: Bool
        /// Its order can be mixed and repeated from here.
        var canOrder: Bool
        var canSkip: Bool
        var shuffle: Bool
        /// `off`, `all` or `one`.
        var repeats: String
        var problem: String

        enum CodingKeys: String, CodingKey {
            case title
            case about
            case line
            case artists
            case art
            case source
            case playing
            case length
            case startedMs = "started_ms"
            case position
            case canSeek = "can_seek"
            case canOrder = "can_order"
            case canSkip = "can_skip"
            case shuffle
            case repeats
            case problem
        }
    }

    nonisolated struct Thermostat: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        var now: Double?
        var goal: Double?
        var heating: Bool
        var state: String
    }

    nonisolated struct Challenge: Codable, Hashable, Sendable {
        var about: String
        var joined: Bool
        var running: Bool
    }

    nonisolated struct Heating: Codable, Hashable, Sendable {
        var aside: String
        var thermostats: [Thermostat]
        var challenge: Challenge?
        var gatewayLost: Bool
        /// The id of the meter, or empty.
        var meter: String
        var power: String

        enum CodingKeys: String, CodingKey {
            case aside
            case thermostats
            case challenge
            case gatewayLost = "gateway_lost"
            case meter
            case power
        }
    }

    nonisolated struct Outside: Codable, Hashable, Sendable {
        var temperature: Double?
        var sky: String
        var sun: String
        var line: String
    }

    /// One hour of the forecast as a bar: as high as it is warm, dark where it is wet.
    nonisolated struct Bar: Codable, Hashable, Sendable, Identifiable {
        var id: Int
        var height: Double
        var wet: Bool
        var about: String
    }

    /// Hours in a row with the same weather, so a change stands out.
    nonisolated struct Spell: Codable, Hashable, Sendable, Identifiable {
        var id: Int
        var sky: String
        var when: String
        var range: String
    }

    nonisolated struct Weather: Codable, Hashable, Sendable {
        var now: String
        var sky: String
        var aside: String
        var bars: [Bar]
        var spells: [Spell]
    }

    nonisolated struct Music: Codable, Hashable, Sendable {
        var aside: String
        var song: Song
        var speakers: [Speaker]
        var groups: [Group]
        /// My Radio, where there is one.
        var radio: Radio?
        /// What else can be done with speakers. These cards are the page's own.
        var links: [Link]
    }

    nonisolated struct Radio: Codable, Hashable, Sendable {
        var on: Bool
        var about: String
    }

    /// A line that opens a card of the page.
    nonisolated struct Link: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var name: String
        var state: String
        var alarm: Bool
    }

    nonisolated struct Lights: Codable, Hashable, Sendable {
        var aside: String
        var lamps: [Lamp]
        var rooms: [Lamp]
        var scenes: [Scene]
    }

    /// The most useful thing to do now, as one big button. `order` is what it asks for, or empty when it
    /// opens the card `opens`.
    nonisolated struct Main: Codable, Hashable, Sendable {
        var label: String
        var order: String
        var opens: String
    }

    nonisolated struct Screen: Codable, Hashable, Sendable {
        /// `connecting`, `up` or `down`.
        var link: String
        var notice: String
        /// Something is known, so there is more to draw than a sign of waiting.
        var known: Bool
        var sentence: String
        /// How brightly the ember of the station glows, from 0 to 1.
        var ember: Double
        var outside: Outside
        var main: Main?
        var music: Music?
        var lights: Lights?
        var heating: Heating?
        var sensors: [Sensor]
        var weather: Weather?
        var house: [Link]
    }

    nonisolated struct Tint: Codable, Hashable, Sendable {
        var name: String
        var colour: String
    }

    nonisolated struct LampCard: Codable, Hashable, Sendable {
        var lamp: Lamp
        var about: String
        /// Where the white it shows is between 2000 and 6500 kelvin, while it shows one.
        var kelvin: Double?
        /// The name people give that white, with its number.
        var white: String
        /// Its colour from 0 to 360, while it shows one.
        var hue: Double?
        var tints: [Tint]
        var scenes: [Scene]
    }

    nonisolated struct SpeakerCard: Codable, Hashable, Sendable {
        var speaker: Speaker
        var about: String
        var delay: Double
        var timing: String
    }

    nonisolated struct ThermostatCard: Codable, Hashable, Sendable {
        var thermostat: Thermostat
        var about: String
        var face: String
    }

    nonisolated struct QueueRow: Codable, Hashable, Sendable, Identifiable {
        var id: String
        var title: String
        var about: String
        var art: String
        var kind: String
        var clip: Bool
    }

    nonisolated struct QueueCard: Codable, Hashable, Sendable {
        var title: String
        var rows: [QueueRow]
        /// The place of the first row in the whole queue, for moving one.
        var first: Int
        /// Instead of rows, or under them.
        var note: String
        /// Rows can be thrown out and moved. What the Spotify app plays next is not ours to change.
        var ours: Bool
        var waiting: Bool
        var failed: Bool
    }

    nonisolated struct Lyrics: Codable, Hashable, Sendable {
        var lines: [Line]
        /// The lines have times, so they follow the song.
        var timed: Bool
        var note: String
        var source: String
        var waiting: Bool
        var failed: Bool
    }

    nonisolated struct NowCard: Codable, Hashable, Sendable {
        var song: Song
        var under: String
        var rooms: String
        var radio: String
        var canSing: Bool
        /// Missing when it cannot be one.
        var favourite: Bool?
        var uri: String
        var repeats: String
        var hint: String
        var queue: QueueCard
        var lyrics: Lyrics

        enum CodingKeys: String, CodingKey {
            case song
            case under
            case rooms
            case radio
            case canSing = "can_sing"
            case favourite
            case uri
            case repeats
            case hint
            case queue
            case lyrics
        }
    }

    /// Only the one that is open is there. None is when its thing has just been removed.
    nonisolated struct Card: Codable, Hashable, Sendable {
        var now: NowCard?
        var lamp: LampCard?
        var speaker: SpeakerCard?
        var thermostat: ThermostatCard?
    }

    nonisolated struct Order: Codable, Hashable, Sendable, Identifiable {
        /// `lamp`, `dim`, `warmth`, `colour`, `tint`, `lights-off`, `scene`, `speaker`, `volume`,
        /// `all-volumes`, `delay`, `group`, `music`, `seek`, `shuffle`, `repeat`, `radio`, `love`, `queue-go`,
        /// `queue-app` for one of the Spotify app, `queue-remove`, `queue-move`, `queue-clear` or `heat`.
        var order: String
        var id: String = ""
        /// The id is a room of lamps, and not one lamp.
        var group: Bool = false
        var on: Bool?
        var number: Double?
        var word: String = ""
    }

    /// A message for the server. The answer goes to `Home.answered` with the same number.
    nonisolated struct Post: Codable, Hashable, Sendable {
        var order: Int
        var path: String
        var body: String
    }
}
