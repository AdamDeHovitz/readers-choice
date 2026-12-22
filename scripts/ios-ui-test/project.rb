# Writes the throwaway Xcode project that scripts/ios-sim.sh test runs: one UI
# test target with every Swift file in the given folder.
require "xcodeproj"

work = ARGV.fetch(0)
project = Xcodeproj::Project.new(File.join(work, "UITest.xcodeproj"))
target = project.new_target(:ui_test_bundle, "UITest", :ios, "17.0")
target.add_file_references(
  Dir[File.join(work, "*.swift")].map { |file| project.new_file(File.basename(file)) }
)
target.build_configurations.each do |config|
  config.build_settings.merge!(
    "GENERATE_INFOPLIST_FILE" => "YES",
    "PRODUCT_BUNDLE_IDENTIFIER" => "test.local.uitest",
    "SWIFT_VERSION" => "5.0",
    "CODE_SIGNING_ALLOWED" => "NO"
  )
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_test_target(target)
scheme.save_as(project.path, "UITest")
