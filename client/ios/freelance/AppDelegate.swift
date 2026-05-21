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

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    FirebaseApp.configure()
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
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    let provider = RCTBundleURLProvider.sharedSettings()
    Self.configurePackagerHostIfNeeded(provider)
    return provider.jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }

  /// Physical devices cannot use localhost. Xcode writes Mac LAN IP to ip.txt at build time.
  private static func configurePackagerHostIfNeeded(_ provider: RCTBundleURLProvider) {
    guard let ipPath = Bundle.main.path(forResource: "ip", ofType: "txt"),
          let ip = try? String(contentsOf: URL(fileURLWithPath: ipPath), encoding: .utf8)
            .trimmingCharacters(in: .whitespacesAndNewlines),
          !ip.isEmpty
    else {
      return
    }
    provider.jsLocation = ip.contains(":") ? ip : "\(ip):8081"
  }
}
