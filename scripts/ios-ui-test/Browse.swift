import XCTest

/// The tabs, joining clubs from Browse, and starting one. Carol joins Open
/// House Readers and creates "Simulator Society": delete both afterwards. Her
/// request to Night Shift Book Club is withdrawn.
final class Browse: AppTestCase {
  func testTabsAndJoining() {
    signIn("carol@example.test")
    shot("my-clubs")
    // Left open, it shouldn't be what's under the club joined below.
    tap("Seed Club")
    tap("Members")
    expect("Leave club")
    openTab("Browse")
    expect("Open House Readers")
    shot("browse")

    tap("Night Shift Book Club")
    expect("Ask to join")
    shot("request-sheet")
    type("I work nights too", into: app.textViews.firstMatch)
    shot("request-keyboard")
    tap("Ask to join")
    expect("Cancel request")
    shot("requested")
    tap("Cancel request")
    expect("Ask to join")
    app.swipeDown(velocity: .fast)

    tap("Open House Readers")
    tap("Join club")
    tap("Open club")
    expect("Schedule")
    shot("joined-club")
    // My clubs sits underneath, though we came from Browse.
    app.navigationBars.buttons.firstMatch.tap()
    expect("Seed Club")
    expect("Open House Readers")
    shot("my-clubs-after")
    openTab("Settings")
    shot("settings")
  }

  func testNewClub() {
    signIn("carol@example.test")
    tap("New club")
    expect("Name")
    shot("new-club")
    type("Simulator Society", into: app.textFields["Name"])
    shot("new-club-keyboard")
    tap("Create club")
    expect("Schedule")
    shot("created-club")
    openTab("Browse")
    expect("Simulator Society")
  }
}
