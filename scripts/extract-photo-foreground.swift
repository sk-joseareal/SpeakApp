// Local macOS Vision foreground segmentation. No network or image regeneration.
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

func extract() throws {
guard CommandLine.arguments.count == 3 else {
    throw NSError(domain: "VocabularyCutout", code: 1, userInfo: [NSLocalizedDescriptionKey: "Usage: extract_foreground input.png output-mask.png"])
}
let input = URL(fileURLWithPath: CommandLine.arguments[1])
let output = URL(fileURLWithPath: CommandLine.arguments[2])
let handler = VNImageRequestHandler(url: input, options: [:])
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
    throw NSError(domain: "VocabularyCutout", code: 2, userInfo: [NSLocalizedDescriptionKey: "No foreground instance found"])
}
let mask = try observation.generateScaledMaskForImage(forInstances: observation.allInstances, from: handler)
let image = CIImage(cvPixelBuffer: mask)
let context = CIContext(options: [.workingColorSpace: NSNull()])
guard let cg = context.createCGImage(image, from: image.extent, format: .L8,
                                    colorSpace: CGColorSpaceCreateDeviceGray()),
      let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else {
    throw NSError(domain: "VocabularyCutout", code: 3, userInfo: [NSLocalizedDescriptionKey: "Cannot write mask"])
}
CGImageDestinationAddImage(destination, cg, nil)
guard CGImageDestinationFinalize(destination) else { throw NSError(domain: "VocabularyCutout", code: 4, userInfo: [NSLocalizedDescriptionKey: "Cannot finalize mask"]) }
print("Mask: \(output.lastPathComponent), instances: \(observation.allInstances.count)")
}
do { try extract() }
catch {
    FileHandle.standardError.write(Data(("Foreground extraction failed: \(error.localizedDescription)\n").utf8))
    exit(1)
}
