import XCTest

/// Carol suggests a theme, rewords it and deletes it, so seed data ends as it
/// started. Meanwhile the screen picks up what another member adds: run
/// scripts/api-as.sh beside it to see that.
final class EditTheme: AppTestCase {
  func testEdit() {
    signIn("carol@example.test")
    tap("Seed Club")
    tap("Themes")
    tap("Suggest a theme")
    type("Heist narators", into: app.textFields["Theme"])
    tap("Suggest theme")
    tap("Edit Heist narators")
    shot("edit")
    rename("Heist narators", to: "Heist narrators")
    tap("Save")
    expect("Edit Heist narrators")
    shot("renamed")

    tap("Delete Heist narrators")
    app.alerts.buttons["Delete"].tap()
    XCTAssertTrue(element("Edit Heist narrators").waitForNonExistence(timeout: 10))
  }

  private func rename(_ from: String, to name: String) {
    let field = app.textFields["Theme"]
    XCTAssertEqual(field.value as? String, from)
    field.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
    field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: from.count))
    field.typeText(name)
    XCTAssertEqual(field.value as? String, name)
  }
}
