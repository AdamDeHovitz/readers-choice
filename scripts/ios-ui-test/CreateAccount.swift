import XCTest

/// A new reader signs up in the app. Leaves the account
/// "simulator-new@example.test": delete that user afterwards.
final class CreateAccount: AppTestCase {
  func testCreateAccount() {
    app.launch()
    if app.tabBars.firstMatch.waitForExistence(timeout: 3) { signOut() }
    tap("New here? Create an account")
    expect("Your name is what other members see")
    shot("create-account")

    // An email that's taken, then a password that's too short.
    fill(name: "New Reader", email: "bob@example.test", password: "password123")
    expect("Could not register with these details")
    shot("taken")
    replace("bob@example.test", with: "simulator-new@example.test", in: app.textFields["Email"])
    replace("password123", with: "short", in: app.secureTextFields["Password"])
    app.secureTextFields["Password"].typeText("\n")
    expect("Password must be at least 8 characters")

    replace("short", with: "password123", in: app.secureTextFields["Password"])
    app.secureTextFields["Password"].typeText("\n")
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

  private func replace(_ old: String, with new: String, in field: XCUIElement) {
    field.tap()
    let delete = XCUIKeyboardKey.delete.rawValue
    field.typeText(String(repeating: delete, count: old.count) + new)
  }
}
