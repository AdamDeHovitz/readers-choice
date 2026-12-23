import XCTest

/// Libraries while voting, and the club calendar. Carol starts and ends with
/// no libraries, no votes and the "Vote for any" ballot. Asks Libby's live
/// directory. Undo afterwards: Carol's row in calendar_feed_tokens.
final class Libraries: AppTestCase {
  func testLibrariesWhileVoting() {
    signIn("carol@example.test")
    tap("Seed Club")
    tap("Schedule")
    tap("Translated Fiction")
    expect("See library waits")
    shot("ballot-no-libraries")

    tap("The Overstory by")
    expect("See library waits")
    shot("sheet-no-libraries")
    app.swipeDown(velocity: .fast)
    tap("See library waits")
    expect("No libraries yet")
    shot("picker-empty")
    let search = app.textFields["Add a library"]
    type("zzzzqqqq", into: search)
    expect("No libraries found")
    app.buttons["Clear text"].firstMatch.tap()
    type("Brooklyn", into: search)
    expect("Add Brooklyn Public Library")
    shot("picker-search")
    tap("Add Brooklyn Public Library")
    expect("Remove Brooklyn Public Library")
    shot("picker-added")
    app.navigationBars.buttons["Done"].tap()

    // Each book says how soon, and its sheet says where.
    let row = app.descendants(matching: .any).matching(
      NSPredicate(format: "label BEGINSWITH 'The Overstory by' AND label CONTAINS 'Brooklyn'")
    ).firstMatch
    XCTAssertTrue(row.waitForExistence(timeout: 15), "No availability on the ballot")
    shot("ballot-waits")
    tap("The Overstory by")
    expect("At your libraries")
    shot("sheet-waits")
    app.swipeUp()
    shot("sheet-waits-full")
    tap("Manage libraries")
    expect("Remove Brooklyn Public Library")
    shot("picker-over-sheet")
    app.navigationBars.buttons["Done"].tap()
    expect("At your libraries")
    app.swipeDown(velocity: .fast)
    app.swipeDown(velocity: .fast)

    // Ranked rows have a fixed height, with room for the line.
    tap("Rank them")
    tap("Rank The Overstory")
    tap("Rank Braiding Sweetgrass")
    expect("Reorder Braiding Sweetgrass")
    shot("ranked-waits")
    tap("Take The Overstory off your ranking")
    tap("Take Braiding Sweetgrass off your ranking")
    tap("Vote for any")
    expect("Vote for The Overstory")

    openTab("Settings")
    shot("settings")
    tap("Libraries")
    tap("Remove Brooklyn Public Library")
    expect("No libraries yet")
    shot("settings-libraries")
    openTab("My clubs")
    expect("See library waits")
  }

  func testCalendar() {
    signIn("carol@example.test")
    tap("Seed Club")
    tap("Schedule")
    expect("Add to calendar")
    shot("schedule")
    tap("Add to calendar")
    expect("Reset my calendar link")
    shot("calendar-sheet")
    app.swipeUp()
    shot("calendar-sheet-full")
    tap("Reset my calendar link")
    shot("calendar-reset")
    app.alerts.buttons["Reset link"].tap()
    sleep(2)
    tap("Share link")
    sleep(2)
    shot("calendar-share")
    app.terminate()

    signIn("carol@example.test")
    tap("Seed Club")
    tap("Schedule")
    tap("Add to calendar")
    expect("Reset my calendar link")
    tap("Add to Apple Calendar")
    let calendar = XCUIApplication(bundleIdentifier: "com.apple.mobilecal")
    XCTAssertTrue(calendar.wait(for: .runningForeground, timeout: 15), "Calendar didn't open")
    // Calendar's own welcome screen covers the offer the first time.
    let welcome = calendar.buttons["Continue"]
    if welcome.waitForExistence(timeout: 5) { welcome.tap() }
    sleep(3)
    shot("apple-calendar")
  }
}
