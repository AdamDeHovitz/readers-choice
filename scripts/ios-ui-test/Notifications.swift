import XCTest

/// Bob allows notifications, a meeting is scheduled, and he taps the message.
/// Needs a fresh install (iOS asks only once) and `npm run push:fake`. While
/// "waiting" is on screen, schedule a meeting in Seed Club as Alice; see
/// "Notifications" in the ios-simulator skill. Undo: delete the meeting.
final class Notifications: AppTestCase {
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  func testAllowsThenOpensOne() {
    signIn("bob@example.test")
    expect("Hear when a meeting is set")
    shot("offer")
    tap("Notify me")
    let allow = springboard.buttons["Allow"]
    XCTAssertTrue(allow.waitForExistence(timeout: 10), "iOS didn't ask")
    shot("ios-asks")
    allow.tap()
    XCTAssertTrue(element("Hear when").waitForNonExistence(timeout: 10))

    openTab("Settings")
    expect("New and moved meetings")
    shot("settings")
    let picked = app.switches["Book picked"]
    XCTAssertEqual(picked.value as? String, "1")
    picked.tap()
    sleep(2)
    XCTAssertEqual(picked.value as? String, "0")
    shot("muted")

    XCUIDevice.shared.press(.home)
    let banner = springboard.staticTexts
      .matching(NSPredicate(format: "label CONTAINS %@", "Nominations are open")).firstMatch
    XCTAssertTrue(banner.waitForExistence(timeout: 90), "No notification came")
    shot("banner")
    banner.tap()
    expect("Nominate a book")
    shot("opened")
  }
}
