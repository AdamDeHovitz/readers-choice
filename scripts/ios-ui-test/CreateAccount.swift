import XCTest

/// A new reader signs up in the app. Leaves the account
/// "simulator-new@example.test": delete that user afterwards. Needs password
/// AutoFill off (see the ios-simulator skill).
final class CreateAccount: AppTestCase {
  func testCreateAccount() {
    app.launch()
    if app.tabBars.firstMatch.waitForExistence(timeout: 3) { signOut() }
    tap("New here? Create an account")
    expect("Your name is what other members see")
    shot("create-account")

    // Half an email, one that's taken, then a password that's too short.
    fill(name: "New Reader", email: "bob", password: "password123")
    expect("Enter a full email address")
    replace("bob", with: "bob@example.test", in: app.textFields["Email"])
    submit()
    expect("Could not register with these details")
    shot("taken")
    replace("bob@example.test", with: "simulator-new@example.test", in: app.textFields["Email"])
    replace("password123", with: "short", in: app.secureTextFields["Password"])
    submit()
    expect("Password must be at least 8 characters")

    replace("short", with: "password123", in: app.secureTextFields["Password"])
    submit()
    XCTAssertTrue(app.tabBars.firstMatch.waitForExistence(timeout: 15), "Not signed in")
    sleep(3)
    shot("signed-up")

    // The new account works on its own.
    signIn("simulator-new@example.test")
    openTab("Settings")
    expect("New Reader · simulator-new@example.test")
    shot("settings")
  }

  private func fill(name: String, email: String, password: String) {
    type(name, into: app.textFields["Name"])
    app.textFields["Name"].typeText("\n") // Return moves to the next field
    type(email, into: app.textFields["Email"])
    app.textFields["Email"].typeText("\n")
    type(password, into: app.secureTextFields["Password"])
    app.secureTextFields["Password"].typeText("\n")
  }

  /// The button, not the header with the same words.
  private func submit() {
    app.buttons.matching(identifier: "Create account").allElementsBoundByIndex.last!.tap()
  }

  private func replace(_ old: String, with new: String, in field: XCUIElement) {
    field.tap()
    let delete = XCUIKeyboardKey.delete.rawValue
    field.typeText(String(repeating: delete, count: old.count) + new)
  }
}
