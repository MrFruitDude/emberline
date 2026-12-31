import Foundation

/// How long this app has been running, for the checks that measure its start.
enum Measure {
    static var wanted: Bool { UserDefaults.standard.bool(forKey: "measure") }

    static func sinceStart() -> Int {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var question = [CTL_KERN, KERN_PROC, KERN_PROC_PID, getpid()]
        guard sysctl(&question, 4, &info, &size, nil, 0) == 0 else { return -1 }
        let start = info.kp_proc.p_starttime
        return Int((Date.now.timeIntervalSince1970 - Double(start.tv_sec) - Double(start.tv_usec) / 1_000_000) * 1000)
    }
}
