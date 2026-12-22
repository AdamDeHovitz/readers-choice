import XCTest

/// Members, requests, invite links and roles. Carol creates "Simulator
/// Members" with bob and dave passing through: delete the club afterwards.
final class Members: AppTestCase {
  func testMembersAndInvites() {
    signIn("carol@example.test")
    tap("New club")
    type("Simulator Members", into: app.textFields["Name"])
    tap("Create club")

    // Share the invite link, and take requests.
    tap("Members")
    expect("1 member")
    shot("members-alone")
    tap("Invite people")
    let link = app.staticTexts.matching(
      NSPredicate(format: "label CONTAINS '/join/'")
    ).firstMatch
    XCTAssertTrue(link.waitForExistence(timeout: 10), "No invite link")
    let code = String(link.label.split(separator: "/").last!)
    shot("invite-sheet")
    tap("Share link")
    sleep(2)
    shot("share-sheet")
    app.terminate()

    signIn("carol@example.test")
    openMembers()
    app.swipeUp()
    tap("Approval required")
    shot("join-policy")

    // Dave asks from Browse.
    signIn("dave@example.test")
    openTab("Browse")
    tap("Simulator Members")
    type("Carol's friend", into: app.textViews.firstMatch)
    tap("Ask to join")
    expect("Cancel request")

    // Bob opens the link signed out, and lands on the invite after signing in.
    signIn("bob@example.test")
    signOut()
    expect("Email")
    app.open(URL(string: "readerschoice://join/\(code)")!)
    expect("Sign in to join the club")
    shot("sign-in-invited")
    type("bob@example.test", into: app.textFields["Email"])
    type("password123", into: app.secureTextFields["Password"])
    app.secureTextFields["Password"].typeText("\n")
    expect("YOU'RE INVITED")
    shot("invited")
    tap("Join club")
    // The next screen's links to its parts, for a member who can't manage.
    tap("Members")
    expect("2 members")
    XCTAssertFalse(element("Requests to join").exists)
    XCTAssertFalse(app.buttons["Invite people"].exists)
    shot("members-as-member")

    // Opened again while signed in, the link offers the club itself.
    app.open(URL(string: "readerschoice://join/\(code)")!)
    expect("YOU'RE A MEMBER")
    app.open(URL(string: "readerschoice://join/\(code)")!) // and once more
    sleep(2)
    tap("Open club")
    tap("Members")
    sleep(1)
    XCTAssertFalse(element("YOU'RE A MEMBER").exists, "The invite came back")
    tap("Leave club")
    app.alerts.buttons["Leave"].tap()
    expect("Seed Club")
    XCTAssertFalse(element("Simulator Members").exists)
    shot("left")
    app.open(URL(string: "readerschoice://join/\(code)")!)
    expect("YOU'RE INVITED")

    // Carol lets dave in, makes him an admin and back, then removes him.
    signIn("carol@example.test")
    tap("Simulator Members")
    expect("Members, 1 asking to join")
    shot("club-home-request")
    tap("Members")
    expect("Requests to join")
    shot("requests")
    tap("Approve Dave")
    expect("2 members")
    tap("Dave")
    shot("manage-member")
    tap("Make admin")
    expect("Dave Outsider, Admin")
    shot("two-admins")

    // Stepping down closes the sheet, and takes the admin parts away.
    tap("Carol Member, Admin")
    tap("Remove as admin")
    app.alerts.buttons["Stop being an admin"].tap()
    XCTAssertTrue(app.buttons["Invite people"].waitForNonExistence(timeout: 10))
    expect("Leave club")
    XCTAssertFalse(element("Only admins").exists)
    shot("stepped-down")
    signIn("dave@example.test")
    openMembers()
    tap("Carol Member")
    tap("Make admin")
    expect("Carol Member, Admin")
    signIn("carol@example.test")
    openMembers()
    tap("Dave")
    tap("Remove from club")
    app.alerts.buttons["Remove"].tap()
    expect("1 member")
    // The last admin can't leave.
    tap("Leave club")
    app.alerts.buttons["Leave"].tap()
    expect("Leave club")
    sleep(2)
    shot("last-admin")

    // Removing him turned the link off.
    app.open(URL(string: "readerschoice://join/\(code)")!)
    expect("Invalid or expired invite link")
    shot("invalid-invite")
  }

  private func openMembers() {
    tap("Simulator Members")
    tap("Members")
    expect("Invite people")
  }
}
