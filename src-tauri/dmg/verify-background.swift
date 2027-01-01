import AppKit
import Foundation

// Resolve Finder's actual background bookmark on a fresh read-only mount.
let args = CommandLine.arguments
let expected = URL(fileURLWithPath: args[1]).resolvingSymlinksInPath()
let data = FileHandle.standardInput.readDataToEndOfFile()
var stale = false
let url = try URL(resolvingBookmarkData: data, options: [.withoutUI, .withoutMounting],
                  relativeTo: nil, bookmarkDataIsStale: &stale)
guard url.resolvingSymlinksInPath().path == expected.path,
      let image = NSImage(contentsOf: url), image.isValid,
      image.size == NSSize(width: Int(args[2])!, height: Int(args[3])!)
else {
    fputs("Finder background unavailable or unexpected size: \(url.path)\n", stderr)
    exit(1)
}
print("Verified Finder background \(url.lastPathComponent) \(image.size)")
