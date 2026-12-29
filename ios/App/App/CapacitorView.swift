import SwiftUI
import Capacitor
import HealthKit

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        NutriPrepViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}


final class NutriPrepViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(NutriPrepHealthPlugin())
    }
}

@objc(NutriPrepHealthPlugin)
public class NutriPrepHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NutriPrepHealthPlugin"
    public let jsName = "NutriPrepHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "readToday", returnType: CAPPluginReturnPromise)
    ]

    private let healthStore = HKHealthStore()

    @objc func readToday(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let stepType = HKQuantityType.quantityType(forIdentifier: .stepCount)
        else {
            call.reject("Apple Health is unavailable.")
            return
        }

        healthStore.requestAuthorization(toShare: [], read: [stepType]) {
            success, error in

            guard success, error == nil else {
                call.reject("Unable to request Apple Health access.")
                return
            }

            let now = Date()
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = .current
            let start = calendar.startOfDay(for: now)

            let predicate = HKQuery.predicateForSamples(
                withStart: start,
                end: now,
                options: .strictStartDate
            )

            let query = HKStatisticsQuery(
                quantityType: stepType,
                quantitySamplePredicate: predicate,
                options: .cumulativeSum
            ) { _, result, error in

                guard error == nil,
                      let quantity = result?.sumQuantity()
                else {
                    call.reject("No readable steps today. Check Health permissions or add test data.")
                    return
                }

                let count = quantity.doubleValue(for: .count())

                guard count.isFinite, count >= 0, count <= 200000 else {
                    call.reject("Invalid step count.")
                    return
                }

                let formatter = DateFormatter()
                formatter.locale = Locale(identifier: "en_US_POSIX")
                formatter.calendar = calendar
                formatter.timeZone = .current
                formatter.dateFormat = "yyyy-MM-dd"

                call.resolve([
                    "count": Int(count.rounded()),
                    "day": formatter.string(from: now)
                ])
            }
            self.healthStore.execute(query)
        }
    }
}
