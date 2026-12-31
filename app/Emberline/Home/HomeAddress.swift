import Foundation
import Security

/// Where the home is. It never leaves this device. It lies in the keychain, because that is what the
/// app and its widgets share.
nonisolated enum HomeAddress {
    /// The start argument of the checks comes first.
    static var current: URL? { (UserDefaults.standard.string(forKey: "address") ?? stored).flatMap { url($0) } }

    static func url(_ text: String) -> URL? { URL(string: text).flatMap { $0.host() == nil ? nil : $0 } }

    static func keep(_ address: String) {
        SecItemDelete(place as CFDictionary)
        var item = place
        item[kSecValueData as String] = Data(address.utf8)
        // Widgets also draw while the phone is locked.
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    private static var stored: String? {
        var question = place
        question[kSecReturnData as String] = true
        var found: CFTypeRef?
        guard SecItemCopyMatching(question as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        return String(decoding: data, as: UTF8.self)
    }

    private static var place: [String: Any] {
        var place: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "home", kSecAttrAccount as String: "address"]
        if let group = Bundle.main.object(forInfoDictionaryKey: "SharedKeychain") as? String, !group.isEmpty { place[kSecAttrAccessGroup as String] = group }
        return place
    }
}
