import XCTest

/// Helpers for driving the app. Compiled into every scripts/ios-sim.sh test run.
class AppTestCase: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "com.readerschoicellc.readerschoice")

  override func setUp() { continueAfterFailure = false }

  /// The first element whose accessibility label starts with `label`. Text the
  /// app shows in capitals ("UP NEXT") has a label in capitals.
  func element(_ label: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
  }

  /// Wait for an element, then tap it.
  func tap(_ label: String) {
    expect(label)
    element(label).tap()
  }

  func expect(_ label: String) {
    XCTAssertTrue(element(label).waitForExistence(timeout: 10), "No \"\(label)\" on screen")
  }

  /// Sign in as a seed user, from the sign-in screen or an existing session.
  func signIn(_ email: String) {
    app.launch()
    if element("Sign out").waitForExistence(timeout: 3) { tap("Sign out") }
    let field = app.textFields["Email"]
    XCTAssertTrue(field.waitForExistence(timeout: 10))
    field.tap()
    field.typeText(email)
    let password = app.secureTextFields["Password"]
    password.tap()
    password.typeText("password123\n")
    // iOS offers to save the password, over the app.
    for owner in [app, XCUIApplication(bundleIdentifier: "com.apple.springboard")] {
      let decline = owner.buttons["Not Now"]
      if decline.waitForExistence(timeout: 2) { decline.tap() }
    }
    expect("My clubs")
  }

  /// Save a screenshot as SHOTS/<name>.png, once animations settle.
  func shot(_ name: String) {
    sleep(1)
    let folder = ProcessInfo.processInfo.environment["SHOTS"]!
    try! XCUIScreen.main.screenshot().pngRepresentation
      .write(to: URL(fileURLWithPath: "\(folder)/\(name).png"))
  }
}
