import XCTest

/// Example flow: Bob opens Seed Club's schedule. Only reads seed data.
final class Schedule: AppTestCase {
  func testSchedule() {
    signIn("bob@example.test")
    shot("clubs")
    tap("Seed Club")
    expect("Last read")
    shot("club")
    tap("Schedule")
    expect("Unreliable Narrators")
    shot("schedule")
  }
}
