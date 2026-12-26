import XCTest

/// Deletes Carol's account. It can't undo that: run `npm run db:reset` after.
final class DeleteAccount: AppTestCase {
  func testDeleteAccount() {
    signIn("carol@example.test")
    openTab("Settings")
    tap("Delete account")
    XCTAssertTrue(app.alerts["Delete your account?"].waitForExistence(timeout: 5))
    shot("confirm")
    app.alerts.buttons["Cancel"].tap()
    expect("Delete account")
    tap("Delete account")
    app.alerts.buttons["Delete account"].tap()
    XCTAssertTrue(app.textFields["Email"].waitForExistence(timeout: 10))
    shot("signed-out")
  }
}
