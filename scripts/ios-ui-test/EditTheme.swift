import XCTest

/// Carol rewords her theme in Seed Club and puts it back. One letter keeps
/// everyone's answers; a different name warns that it would clear them.
final class EditTheme: AppTestCase {
  func testEdit() {
    signIn("carol@example.test")
    tap("Seed Club")
    tap("Themes")

    typeAtEnd("s", of: "Books Set in One Day")
    XCTAssertFalse(element("That's a different theme").exists)
    save()

    typeAtEnd(" on Mars", of: "Books Set in One Days")
    expect("That's a different theme, so the 1 answer from other members")
    shot("warning")
    closeSheet(showing: "Edit theme")
    shot("list")

    typeAtEnd(XCUIKeyboardKey.delete.rawValue, of: "Books Set in One Days")
    save()
    expect("Edit Books Set in One Day")
    XCTAssertFalse(element("Edit Books Set in One Days").exists)
  }

  /// Open a theme's edit sheet and type after its name.
  private func typeAtEnd(_ text: String, of theme: String) {
    tap("Edit \(theme)")
    let field = app.textFields["Theme"]
    XCTAssertTrue(field.waitForExistence(timeout: 10))
    XCTAssertEqual(field.value as? String, theme)
    sleep(1) // the sheet is still sliding up
    field.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
    XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 10))
    field.typeText(text)
  }

  private func save() {
    tap("Save")
    XCTAssertTrue(element("Edit theme").waitForNonExistence(timeout: 10))
  }
}
