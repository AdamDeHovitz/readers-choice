import XCTest

/// Alice (an admin) schedules a meeting in Seed Club; Carol (a member) can't.
/// Dave's club has too few meetings to suggest dates, so his start blank.
/// Writes a meeting in each club and the theme "Simulator heists": delete them
/// afterwards.
final class ScheduleMeeting: AppTestCase {
  func testMemberHasNoButton() {
    signIn("carol@example.test")
    tap("Seed Club")
    tap("Schedule")
    expect("Upcoming")
    XCTAssertFalse(element("Schedule a meeting").exists)
    shot("member-schedule")
  }

  func testAdminSchedules() {
    signIn("alice@example.test")
    tap("Seed Club")
    tap("Schedule")
    shot("admin-schedule")
    tap("Schedule a meeting")
    expect("Meeting date & time")
    shot("form")
    if element("Pick a date: meeting date").exists {
      tap("Pick a date: meeting date")
    }
    type("Simulator heists", into: app.textFields["Theme"])
    shot("form-filled")
    app.swipeUp()
    app.swipeUp()
    shot("form-end")
    tap("Create meeting")
    expect("Simulator heists")
    shot("created")
  }

  func testBlankDates() {
    signIn("dave@example.test")
    tap("Other Club")
    tap("Schedule")
    tap("Schedule a meeting")
    expect("Pick a date: meeting date & time")
    XCTAssertFalse(app.buttons["Create meeting"].isEnabled)
    shot("blank")
    tap("Pick a date: meeting date & time")
    tap("Pick a date: nomination deadline")
    tap("Clear nomination deadline")
    expect("Pick a date: nomination deadline")
    tap("Pick a date: voting deadline")
    // Voting opens when nominations close, so it needs that deadline too.
    expect("Add a nomination deadline.")
    XCTAssertFalse(app.buttons["Create meeting"].isEnabled)
    shot("blank-needs-nomination")
    tap("Pick a date: nomination deadline")
    XCTAssertFalse(element("Add a nomination deadline.").exists)
    shot("blank-filled")
    app.swipeUp()
    app.swipeUp()
    tap("Create meeting")
    expect("Upcoming")
    shot("blank-created")
  }

  func testPicksSuggestedThemeThenCancels() {
    signIn("alice@example.test")
    tap("Seed Club")
    tap("Schedule")
    tap("Schedule a meeting")
    let theme = app.textFields["Theme"]
    XCTAssertTrue(theme.waitForExistence(timeout: 10))
    theme.tap()
    shot("theme-suggestions")
    tap("Use theme Books Set in One Day")
    XCTAssertEqual(theme.value as? String, "Books Set in One Day")
    XCTAssertFalse(element("Use theme ").exists)
    app.swipeUp()
    app.swipeUp()
    tap("Cancel")
    expect("Upcoming")
  }
}
