import Foundation

struct Reading: Codable, Equatable {
    let count: Int
    let date: Date
    static let kind = "NutriPrepDailySteps"

    private static var store: UserDefaults? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "NPGroup") as? String else { return nil }
        return UserDefaults(suiteName: group)
    }

    static func today() -> Reading? {
        guard let data = store?.data(forKey: "steps"),
              let reading = try? JSONDecoder().decode(Reading.self, from: data),
              Calendar.current.isDateInToday(reading.date) else { return nil }
        return reading
    }

    static func replace(_ newValue: Reading?) {
        if let value = newValue, let data = try? JSONEncoder().encode(value) {
            store?.set(data, forKey: "steps")
        } else {
            store?.removeObject(forKey: "steps")
        }
    }

    var reviewURL: URL? {
        guard let host = Bundle.main.object(forInfoDictionaryKey: "NPHost") as? String,
              let path = Bundle.main.object(forInfoDictionaryKey: "NPPath") as? String,
              Calendar.current.isDateInToday(date) else { return nil }
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.calendar = Calendar(identifier: .gregorian)
        format.timeZone = .current
        format.dateFormat = "yyyy-MM-dd"
        var link = URLComponents()
        link.scheme = "https"
        link.host = host
        link.path = path
        link.queryItems = [URLQueryItem(name: "from", value: "phone")]
        link.fragment = "np-steps=\(count)&day=\(format.string(from: date))"
        return link.url
    }
}
