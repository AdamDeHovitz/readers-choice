import XCTest

/// A meeting from both sides. Carol (a member) nominates, votes and ranks;
/// Alice (an admin) edits, watches the tally, picks the book, and logs and
/// deletes a past meeting. Needs "Station Eleven" nominated for Translated
/// Fiction. Undo afterwards: Carol's nomination and ballot, the picked book on
/// the December meeting, and the theme "Simulator classics".
final class Meeting: AppTestCase {
  func openMeeting(_ row: String) {
    tap("Seed Club")
    tap("Schedule")
    tap(row)
  }

  /// A multi-line field, whose label runs on into its placeholder.
  func textArea(_ label: String) -> XCUIElement {
    let field = app.textViews
      .matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
    XCTAssertTrue(field.waitForExistence(timeout: 10), "No \"\(label)\" field")
    return field
  }

  /// Scroll by dragging up from an element.
  func drag(from label: String) {
    let start = element(label).coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
    start.press(
      forDuration: 0.05, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -150)))
  }

  func testMemberNominates() {
    signIn("carol@example.test")
    openMeeting("Personal Obsessions")
    expect("Nominated so far")
    XCTAssertFalse(app.navigationBars.buttons["Manage meeting"].exists)
    shot("nominating")
    tap("Nominate a book")
    let search = app.textFields["Search for a book"]
    XCTAssertTrue(search.waitForExistence(timeout: 10))
    type("The Left Hand of Darkness", into: search)
    expect("The Left Hand of Darkness by")
    shot("search")
    tap("The Left Hand of Darkness by")
    expect("Choose a different book")
    type("Winter, politics, tea.", into: textArea("Note"))
    shot("nominate")
    tap("Nominate this book")
    expect("Nominated so far")
    tap("The Left Hand of Darkness by")
    tap("Edit your note")
    shot("own-nomination")
    tap("Save note")
    expect("Edit your note")
  }

  func testMemberVotesThenRanks() {
    signIn("carol@example.test")
    openMeeting("Translated Fiction")
    XCTAssertFalse(element("Current results").exists)
    shot("ballot")
    tap("Vote for The Overstory")
    expect("Voted for The Overstory")
    shot("voted")
    tap("The Overstory by")
    shot("book-sheet")
    app.swipeDown(velocity: .fast)
    tap("Rank them")
    app.alerts.buttons["Switch"].tap()
    tap("Rank The Overstory")
    tap("Rank Braiding Sweetgrass")
    tap("Rank Station Eleven")
    expect("Reorder Station Eleven")
    shot("ranked")
    let last = element("Reorder Station Eleven")
    let first = element("Reorder The Overstory")
    last.press(forDuration: 0.1, thenDragTo: first)
    sleep(2)
    shot("reordered")
    XCTAssertEqual(last.value as? String, "1 of 3")
    XCTAssertEqual(first.value as? String, "2 of 3")
    tap("Take The Overstory off your ranking")
    expect("Rank The Overstory")
    // What was saved, not what's cached.
    app.terminate()
    app.launch()
    openMeeting("Translated Fiction")
    expect("Reorder Station Eleven")
    XCTAssertEqual(element("Reorder Station Eleven").value as? String, "1 of 2")
    shot("ranked-reloaded")
  }

  func testAdminRunsAMeeting() {
    signIn("alice@example.test")
    tap("Seed Club")
    shot("club-home")
    tap("Schedule")
    tap("Translated Fiction")
    app.swipeUp()
    shot("admin-voting")
    tap("Current results")
    expect("Round by round")
    shot("live-results")
    app.navigationBars.buttons.element(boundBy: 0).tap()
    tap("Manage meeting")
    shot("menu")
    tap("Edit meeting")
    expect("Meeting date & time")
    shot("edit")
    app.swipeUp()
    app.swipeUp()
    tap("Save changes")
    expect("Translated Fiction")
  }

  func testAdminPicksTheBook() {
    signIn("alice@example.test")
    openMeeting("December 2026")
    expect("Voting results")
    shot("awaiting-pick")
    tap("How the vote went")
    shot("results")
    app.swipeUp()
    shot("results-end")
    app.navigationBars.buttons.element(boundBy: 0).tap()
    tap("Pick the book")
    shot("pick")
    tap("Pick Station Eleven")
    shot("pick-confirm")
    app.alerts.buttons["Pick it"].tap()
    expect("The book")
    shot("finalized")
  }

  func testAdminLogsThenDeletes() {
    signIn("alice@example.test")
    tap("Seed Club")
    tap("Schedule")
    tap("Log a past meeting")
    let search = app.textFields["Which book did you read?"]
    XCTAssertTrue(search.waitForExistence(timeout: 10))
    type("Pride and Prejudice", into: search)
    tap("Pride and Prejudice by")
    tap("Pick a date: meeting date")
    type("Simulator classics", into: app.textFields["Theme"])
    shot("log-past")
    // The keyboard covers the button. Drag the page, not the focused field,
    // which keeps the touch.
    drag(from: "Meeting date & time")
    shot("log-past-dragged")
    tap("Log meeting")
    tap("Simulator classics")
    expect("The book")
    shot("logged")
    tap("Manage meeting")
    tap("Delete meeting")
    app.alerts.buttons["Delete"].tap()
    expect("Log a past meeting")
    XCTAssertFalse(element("Simulator classics").exists)
  }
}
