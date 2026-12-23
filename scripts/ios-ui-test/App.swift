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
    // A closing sheet or keyboard can still cover it, and swallow the tap. So
    // can iOS's offer to save the password, which shows up late.
    for _ in 0..<10 where !element(label).isHittable {
      declineSavingPassword()
      // At large text sizes it can be off screen, or behind the tab bar or keyboard.
      let keyboard = app.keyboards.firstMatch
      let bottom = keyboard.exists ? keyboard.frame.minY : app.frame.maxY - 100
      if element(label).frame.maxY > bottom { drag(from: bottom - 20, by: -200) }
      if element(label).frame.minY < 130 { drag(from: 200, by: 200) }
    }
    wait(element(label), "hittable == true", "\"\(label)\" is covered")
    element(label).tap()
  }

  /// Scroll by dragging from a height on screen: up (negative) to go down the page.
  private func drag(from y: CGFloat, by distance: CGFloat) {
    let start = app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: app.frame.midX, dy: y))
    start.press(forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: distance)))
  }

  /// Swipe a sheet away. The first swipes may only scroll it, or halve it.
  func closeSheet(showing label: String) {
    for _ in 0..<5 where element(label).exists {
      app.swipeDown(velocity: .fast)
      sleep(1)
    }
    XCTAssertFalse(element(label).exists, "The sheet with \"\(label)\" is still open")
  }

  /// Type into a field once it has focus; earlier keystrokes get lost.
  func type(_ text: String, into field: XCUIElement) {
    wait(field, "hittable == true", "\(field) is covered")
    field.tap()
    wait(field, "hasKeyboardFocus == true", "\(field) has no focus")
    var typed: Int?
    for _ in 0..<3 {
      field.typeText(text)
      typed = (field.value as? String)?.count
      if typed == text.count { break }
      // Lost some: clear it and try again.
      let delete = XCUIKeyboardKey.delete.rawValue
      field.typeText(String(repeating: delete, count: text.count))
    }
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
    expect("My clubs")
    declineSavingPassword(timeout: 4) // it shows up a moment after sign-in
  }

  /// iOS offers to save the password, over the app.
  private func declineSavingPassword(timeout: TimeInterval = 1) {
    for owner in [app, XCUIApplication(bundleIdentifier: "com.apple.springboard")] {
      let decline = owner.buttons["Not Now"]
      if decline.waitForExistence(timeout: timeout) {
        decline.tap()
        break
      }
    }
  }

  /// Save a screenshot as SHOTS/<name>.png, once animations settle.
  func shot(_ name: String) {
    sleep(1)
    let folder = ProcessInfo.processInfo.environment["SHOTS"]!
    try! XCUIScreen.main.screenshot().pngRepresentation
      .write(to: URL(fileURLWithPath: "\(folder)/\(name).png"))
  }
}
