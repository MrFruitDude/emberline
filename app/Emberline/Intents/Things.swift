import AppIntents

/// A lamp, or all lamps of a room.
struct LightEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Light"
    static let defaultQuery = LightQuery()

    /// `lamp:` or `room:` and the id that the home gave it.
    var id: String
    var name: String

    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)", subtitle: isRoom ? "All lights in this room" : nil) }
    var isRoom: Bool { id.hasPrefix("room:") }
    var thing: String { String(id.dropFirst(5)) }
}

struct LightQuery: EntityStringQuery {
    func entities(for ids: [String]) async throws -> [LightEntity] { try await suggestedEntities().filter { ids.contains($0.id) } }
    func entities(matching text: String) async throws -> [LightEntity] { try await suggestedEntities().filter { $0.name.localizedStandardContains(text) } }
    @MainActor func suggestedEntities() async throws -> [LightEntity] {
        let lights = try await HomeOnce().look().lights
        return (lights?.rooms ?? []).map { LightEntity(id: "room:\($0.id)", name: $0.name) } + (lights?.lamps ?? []).map { LightEntity(id: "lamp:\($0.id)", name: $0.name) }
    }
}

struct SceneEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Scene"
    static let defaultQuery = SceneQuery()
    var id: String
    var name: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct SceneQuery: EntityStringQuery {
    func entities(for ids: [String]) async throws -> [SceneEntity] { try await suggestedEntities().filter { ids.contains($0.id) } }
    func entities(matching text: String) async throws -> [SceneEntity] { try await suggestedEntities().filter { $0.name.localizedStandardContains(text) } }
    @MainActor func suggestedEntities() async throws -> [SceneEntity] { try await (HomeOnce().look().lights?.scenes ?? []).map { SceneEntity(id: $0.id, name: $0.name) } }
}

struct SpeakerEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Speaker"
    static let defaultQuery = SpeakerQuery()
    var id: String
    var name: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct SpeakerQuery: EntityStringQuery {
    func entities(for ids: [String]) async throws -> [SpeakerEntity] { try await suggestedEntities().filter { ids.contains($0.id) } }
    func entities(matching text: String) async throws -> [SpeakerEntity] { try await suggestedEntities().filter { $0.name.localizedStandardContains(text) } }
    @MainActor func suggestedEntities() async throws -> [SpeakerEntity] { try await (HomeOnce().look().music?.speakers ?? []).map { SpeakerEntity(id: $0.id, name: $0.name) } }
}

struct HeaterEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Thermostat"
    static let defaultQuery = HeaterQuery()
    var id: String
    var name: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct HeaterQuery: EntityStringQuery {
    func entities(for ids: [String]) async throws -> [HeaterEntity] { try await suggestedEntities().filter { ids.contains($0.id) } }
    func entities(matching text: String) async throws -> [HeaterEntity] { try await suggestedEntities().filter { $0.name.localizedStandardContains(text) } }
    @MainActor func suggestedEntities() async throws -> [HeaterEntity] { try await (HomeOnce().look().heating?.thermostats ?? []).map { HeaterEntity(id: $0.id, name: $0.name) } }
}
