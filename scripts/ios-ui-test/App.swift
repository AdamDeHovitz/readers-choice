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
    // A closing sheet or keyboard can still cover it, and swallow the tap.
    wait(element(label), "hittable == true", "\"\(label)\" is covered")
    element(label).tap()
  }

  /// Type into a field once it has focus; earlier keystrokes get lost.
  func type(_ text: String, into field: XCUIElement) {
    wait(field, "hittable == true", "\(field) is covered")
    field.tap()
    wait(field, "hasKeyboardFocus == true", "\(field) has no focus")
    // None with a hardware keyboard; otherwise it drops keys while sliding up.
    if app.keyboards.firstMatch.waitForExistence(timeout: 1) { sleep(1) }
    field.typeText(text)
    let typed = (field.value as? String)?.count
    XCTAssertEqual(typed, text.count, "Keystrokes lost in \(field)")
  }

  private func wait(_ element: XCUIElement, _ condition: String, _ failure: String) {
    let ready = XCTNSPredicateExpectation(
      predicate: NSPredicate(format: condition), object: element)
    XCTAssertEqual(XCTWaiter().wait(for: [ready], timeout: 10), .completed, failure)
  }

  func expect(_ label: String) {
    XCTAssertTrue(element(label).waitForExistence(timeout: 10), "No \"\(label)\" on screen")
  }

  /// Switch to a tab: "My clubs", "Browse" or "Settings".
  func openTab(_ name: String) {
    let tab = app.tabBars.buttons[name]
    XCTAssertTrue(tab.waitForExistence(timeout: 10), "No \"\(name)\" tab")
    tab.tap()
  }

  func signOut() {
    openTab("Settings")
    tap("Sign out")
    app.alerts.buttons["Sign out"].tap()
  }

  /// Sign in as a seed user, from the sign-in screen or an existing session.
  func signIn(_ email: String) {
    app.launch()
    if app.tabBars.firstMatch.waitForExistence(timeout: 3) { signOut() }
    let field = app.textFields["Email"]
    XCTAssertTrue(field.waitForExistence(timeout: 10))
    type(email, into: field)
    let password = app.secureTextFields["Password"]
    type("password123", into: password)
    password.typeText("\n")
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
