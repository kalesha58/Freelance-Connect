import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import FirebaseCore

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

#if DEBUG
  /// Triggers the iOS local-network permission dialog so Metro can connect on physical devices.
  private var localNetworkBrowser: NetServiceBrowser?
#endif

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    FirebaseApp.configure()

#if DEBUG
    requestLocalNetworkAccessIfNeeded()
#endif

    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    window = UIWindow(frame: UIScreen.main.bounds)

    factory.startReactNative(
      withModuleName: "freelance",
      in: window,
      launchOptions: launchOptions
    )

    return true
  }

#if DEBUG
  private func requestLocalNetworkAccessIfNeeded() {
    let browser = NetServiceBrowser()
    localNetworkBrowser = browser
    browser.searchForServices(ofType: "_http._tcp.", inDomain: "local.")
    DispatchQueue.main.asyncAfter(deadline: .now() + 2.0) { [weak self] in
      browser.stop()
      self?.localNetworkBrowser = nil
    }
  }
#endif
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    let provider = RCTBundleURLProvider.sharedSettings()

    if let (host, port) = Self.metroHostPort() {
      provider.jsLocation = "\(host):\(port)"
      if let url = URL(
        string: "http://\(host):\(port)/index.bundle?platform=ios&dev=true&minify=false"
      ) {
        return url
      }
    }

    return provider.jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }

  /// Host/port for Metro: Xcode env vars (USB iproxy) → bundled ip.txt (LAN Wi‑Fi).
  private static func metroHostPort() -> (host: String, port: String)? {
    let env = ProcessInfo.processInfo.environment
    if let host = env["RCT_METRO_HOST"], !host.isEmpty {
      let port = env["RCT_METRO_PORT"] ?? "8081"
      return (host, port)
    }

    guard let ipPath = Bundle.main.path(forResource: "ip", ofType: "txt"),
          let raw = try? String(contentsOf: URL(fileURLWithPath: ipPath), encoding: .utf8)
            .trimmingCharacters(in: .whitespacesAndNewlines),
          !raw.isEmpty
    else {
      return nil
    }

    if raw.contains(":") {
      let parts = raw.split(separator: ":", maxSplits: 1)
      let host = String(parts[0])
      let port = parts.count > 1 ? String(parts[1]) : "8081"
      return (host, port)
    }

    return (raw, "8081")
  }
}
