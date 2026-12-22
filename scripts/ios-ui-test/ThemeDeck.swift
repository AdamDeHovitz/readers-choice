import XCTest

/// Bob answers, undoes and skips cards in Seed Club's theme deck, by swipe and
/// by button. Every answer is undone, so seed data ends as it started.
final class ThemeDeck: AppTestCase {
  func testDeck() {
    signIn("bob@example.test")
    tap("Seed Club")
    tap("Themes")
    expect("Interested?")
    shot("deck")
    let first = card()

    // A short drag springs back; a long one answers.
    swipe(by: 45)
    XCTAssertEqual(card(), first)
    swipe(by: 190)
    let second = card()
    XCTAssertNotEqual(second, first)
    shot("answered-yes")

    swipe(by: -190)
    XCTAssertNotEqual(card(), second)
    tap("Undo")
    XCTAssertEqual(card(), second)
    tap("Undo")
    XCTAssertEqual(card(), first)

    app.buttons["Not for me"].tap()
    XCTAssertNotEqual(card(), first)
    tap("Undo")
    XCTAssertEqual(card(), first)

    tap("Skip")
    XCTAssertNotEqual(card(), first)
    tap("Undo")
    XCTAssertEqual(card(), first)

    // Swiping up on the card scrolls the page instead of answering.
    topCard.swipeUp()
    shot("top-themes")
    app.swipeDown()
    XCTAssertEqual(card(), first)
  }

  private var topCard: XCUIElement {
    app.descendants(matching: .any)["top-theme-card"].firstMatch
  }

  /// The top card's theme, once the last card has gone.
  private func card() -> String {
    sleep(1)
    XCTAssertTrue(topCard.waitForExistence(timeout: 10), "No card on screen")
    return topCard.label
  }

  /// Drag the top card sideways, slowly enough not to count as a flick.
  private func swipe(by dx: CGFloat) {
    let start = topCard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
    start.press(
      forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: dx, dy: 4)),
      withVelocity: 300, thenHoldForDuration: 0.2)
  }
}
