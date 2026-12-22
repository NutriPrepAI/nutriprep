import SwiftUI
import WidgetKit

struct Entry: TimelineEntry {
    let date: Date
    let reading: Reading?
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry {
        Entry(date: .now, reading: Reading(count: 4250, date: .now))
    }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : Entry(date: .now, reading: Reading.today()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let now = Date()
        let midnight = Calendar.current.dateInterval(of: .day, for: now)?.end ?? now.addingTimeInterval(86400)
        let current = Entry(date: now, reading: Reading.today())
        completion(Timeline(entries: [current, Entry(date: midnight, reading: nil)],
                            policy: .after(min(midnight, now.addingTimeInterval(1800)))))
    }
}

struct StepsView: View {
    let entry: Entry
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Label("NutriPrep", systemImage: "figure.walk")
                .font(.subheadline.bold()).foregroundStyle(.mint)
            Spacer(minLength: 2)
            Text(entry.reading?.count.formatted() ?? "—")
                .privacySensitive().font(.system(size: 32, weight: .bold, design: .rounded))
                .minimumScaleFactor(0.55).lineLimit(1).foregroundStyle(.white)
            Text("Steps today").font(.caption).foregroundStyle(.white)
            if let reading = entry.reading {
                Text(reading.date, style: .time).font(.caption2).foregroundStyle(.mint)
            } else {
                Text("Tap to refresh").font(.caption2).foregroundStyle(.mint)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .containerBackground(for: .widget) {
            LinearGradient(colors: [Color(red: 0.05,green: 0.20,blue: 0.23),
                                    Color(red: 0.04,green: 0.08,blue: 0.15)],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
        }
    }
}

@main
struct NutriPrepWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Reading.kind, provider: Provider()) { StepsView(entry: $0) }
            .configurationDisplayName("NutriPrep Steps")
            .description("See today’s Apple Health step count.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}
