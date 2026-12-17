import UserNotifications
import FirebaseMessaging
import ImageIO
import UniformTypeIdentifiers

final class NotificationService: UNNotificationServiceExtension {
    private let lock = NSLock()
    private var handler: ((UNNotificationContent) -> Void)?
    private var originalContent: UNNotificationContent?
    private var imageTask: URLSessionDownloadTask?
    private lazy var imageSession: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 15
        configuration.timeoutIntervalForResource = 20
        return URLSession(configuration: configuration)
    }()

    override func didReceive(_ request: UNNotificationRequest,
                             withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void) {
        lock.lock()
        handler = contentHandler
        originalContent = request.content
        lock.unlock()

        guard let content = request.content.mutableCopy() as? UNMutableNotificationContent,
              let options = content.userInfo["fcm_options"] as? [String: Any],
              let image = options["image"] as? String,
              let url = URL(string: image), url.scheme?.lowercased() == "https", url.host != nil else {
            finish()
            return
        }

        if url.pathExtension.lowercased() == "webp" {
            downloadWebP(url, content: content)
        } else {
            Messaging.serviceExtension().populateNotificationContent(content) { [weak self] populated in
                self?.finish(populated)
            }
        }
    }

    override func serviceExtensionTimeWillExpire() {
        finish()
    }

    // iOS notification attachments do not accept WebP directly. ImageIO decodes
    // the app's WebP illustrations into bounded PNGs without loading a WebView.
    private func downloadWebP(_ url: URL, content: UNMutableNotificationContent) {
        let task = imageSession.downloadTask(with: url) { [weak self] file, response, error in
            guard let self = self else { return }
            guard error == nil,
                  let http = response as? HTTPURLResponse, http.statusCode == 200,
                  let file = file,
                  let attachment = self.pngAttachment(from: file) else {
                self.finish()
                return
            }
            content.attachments = [attachment]
            self.finish(content)
        }
        lock.lock()
        let active = handler != nil
        if active { imageTask = task }
        lock.unlock()
        if active { task.resume() } else { task.cancel() }
    }

    private func pngAttachment(from file: URL) -> UNNotificationAttachment? {
        do {
            let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size > 0, size <= 1_048_576,
                  let source = CGImageSourceCreateWithURL(file as CFURL, nil),
                  let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                    kCGImageSourceCreateThumbnailFromImageAlways: true,
                    kCGImageSourceCreateThumbnailWithTransform: true,
                    kCGImageSourceThumbnailMaxPixelSize: 1024,
                    kCGImageSourceShouldCacheImmediately: true
                  ] as CFDictionary) else { return nil }
            let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let png = directory.appendingPathComponent("notification.png")
            guard let destination = CGImageDestinationCreateWithURL(png as CFURL, UTType.png.identifier as CFString, 1, nil) else {
                return nil
            }
            CGImageDestinationAddImage(destination, image, nil)
            guard CGImageDestinationFinalize(destination) else { return nil }
            return try UNNotificationAttachment(identifier: "campaign-image", url: png, options: [UNNotificationAttachmentOptionsTypeHintKey: UTType.png.identifier])
        } catch {
            return nil
        }
    }

    // Download completion and the system timeout may race. Deliver exactly once,
    // retaining title, body, campaign_name and all other original payload fields.
    private func finish(_ content: UNNotificationContent? = nil) {
        lock.lock()
        guard let callback = handler, let fallback = originalContent else {
            lock.unlock()
            return
        }
        let task = imageTask
        handler = nil
        originalContent = nil
        imageTask = nil
        lock.unlock()
        task?.cancel()
        callback(content ?? fallback)
    }
}
