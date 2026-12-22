import Combine
import SwiftUI
import HealthKit
import WidgetKit
import UIKit

final class StepReader: ObservableObject {
    static let shared = StepReader()
    private let health = HKHealthStore()
    private let steps = HKQuantityType(.stepCount)
    private var observer: HKObserverQuery?
    @Published var reading = Reading.today()
    @Published var status = "Allow read access to show Apple Health steps on your Home Screen."
    var connected: Bool { UserDefaults.standard.bool(forKey: "requestedSteps") }

    func connect() {
        guard HKHealthStore.isHealthDataAvailable() else {
            status = "Apple Health is unavailable on this device."
            return
        }
        health.requestAuthorization(toShare: [], read: [steps]) { completed, _ in
            DispatchQueue.main.async {
                guard completed else {
                    self.status = "Check your Apple Health permissions and try again."
                    return
                }
                UserDefaults.standard.set(true, forKey: "requestedSteps")
                self.observe()
                self.refresh()
            }
        }
    }

    func observe() {
        guard connected, observer == nil, HKHealthStore.isHealthDataAvailable() else { return }
        let query = HKObserverQuery(sampleType: steps, predicate: nil) { [weak self] _, done, error in
            guard let self = self, error == nil else { done(); return }
            self.refresh { done() }
        }
        observer = query
        health.execute(query)
        health.enableBackgroundDelivery(for: steps, frequency: .hourly) { _, _ in }
    }

    func refresh(completion: @escaping () -> Void = {}) {
        guard connected, HKHealthStore.isHealthDataAvailable() else { completion(); return }
        let now = Date()
        let start = Calendar.current.startOfDay(for: now)
        let predicate = HKQuery.predicateForSamples(withStart: start, end: now, options: .strictStartDate)
        let query = HKStatisticsQuery(quantityType: steps, quantitySamplePredicate: predicate,
                                      options: .cumulativeSum) { _, stats, error in
            let sum = stats?.sumQuantity()?.doubleValue(for: .count())
            DispatchQueue.main.async {
                defer { completion() }
                guard Calendar.current.isDateInToday(now) else { return }
                if error != nil && !UIApplication.shared.isProtectedDataAvailable {
                    self.status = "Unlock your phone to refresh Apple Health."
                    return
                }
                let value = sum.map { Reading(count: Int($0.rounded()), date: now) }
                self.status = value == nil
                    ? "No reading available. Check Steps access in Health or walk a few steps."
                    : "Updated " + now.formatted(date: .omitted, time: .shortened)
                self.reading = value
                Reading.replace(value)
                WidgetCenter.shared.reloadTimelines(ofKind: Reading.kind)
            }
        }
        health.execute(query)
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        StepReader.shared.observe()
        return true
    }
}

@main
struct NutriPrepSteps: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @Environment(\.scenePhase) private var phase
    @StateObject private var reader = StepReader.shared
    private let refreshTimer = Timer.publish(every: 60, on: .main, in: .common).autoconnect()

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.03, green: 0.08, blue: 0.13).ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: 22) {
                        Label("NutriPrep", systemImage: "figure.walk")
                            .font(.title.bold()).foregroundStyle(.mint)
                        Text("Steps today").font(.headline)
                        Text(reader.reading?.count.formatted() ?? "—")
                            .font(.system(size: 60, weight: .bold, design: .rounded))
                        Text(reader.status).foregroundStyle(.secondary)
                        Button(reader.connected ? "Refresh steps" : "Connect Apple Health") {
                            if reader.connected { reader.refresh() } else { reader.connect() }
                        }.buttonStyle(.borderedProminent).tint(.mint).foregroundStyle(.black)
                        if let url = reader.reading?.reviewURL {
                            Link("Review in NutriPrep", destination: url).buttonStyle(.bordered)
                        }
                        Divider()
                        Text("Add your widget").font(.headline)
                        Text("Touch and hold your Home Screen, choose Edit → Add Widget and search for NutriPrep Steps.")
                        Text("The widget uses today’s Apple Health total. Only tapping Review sends that number and date to the web app. You decide whether to save it.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(24)
                }
            }.preferredColorScheme(.dark)
                .onAppear { reader.refresh() }
                .onChange(of: phase) { _, state in if state == .active { reader.refresh() } }
                .onReceive(refreshTimer) { _ in if phase == .active { reader.refresh() } }
        }
    }
}
