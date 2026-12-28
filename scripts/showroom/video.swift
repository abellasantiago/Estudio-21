// Arma un .mp4 (H.264, sin sonido) con los cuadros de una carpeta, en orden de
// nombre, escalados al tamaño pedido. Usa lo que trae macOS: no hace falta ffmpeg.
//   swift video.swift <carpeta> <salida.mp4> <ancho> <alto> <cuadros/s> <bits/s>
import AVFoundation
import AppKit

let a = CommandLine.arguments
let dir = a[1], ancho = Int(a[3])!, alto = Int(a[4])!, fps = Int32(a[5])!, bits = Int(a[6])!
let salida = URL(fileURLWithPath: a[2])
try? FileManager.default.removeItem(at: salida)
let cuadros = try! FileManager.default.contentsOfDirectory(atPath: dir).filter { $0.hasSuffix(".png") }.sorted()

let w = try! AVAssetWriter(outputURL: salida, fileType: .mp4)
w.shouldOptimizeForNetworkUse = true // el índice al principio: arranca sin bajar todo
let entrada = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: ancho, AVVideoHeightKey: alto,
  AVVideoColorPropertiesKey: [
    AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
    AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
    AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
  ],
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: bits, AVVideoMaxKeyFrameIntervalKey: 240,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoAllowFrameReorderingKey: true,
  ],
])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: entrada, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
  kCVPixelBufferWidthKey as String: ancho, kCVPixelBufferHeightKey as String: alto,
])
w.add(entrada)
w.startWriting()
w.startSession(atSourceTime: .zero)
let rgb = CGColorSpace(name: CGColorSpace.sRGB)!
for (i, n) in cuadros.enumerated() {
  autoreleasepool {
    let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: dir + "/" + n) as CFURL, nil)!
    let img = CGImageSourceCreateImageAtIndex(src, 0, nil)!
    var pb: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb)
    CVPixelBufferLockBaseAddress(pb!, [])
    let c = CGContext(data: CVPixelBufferGetBaseAddress(pb!), width: ancho, height: alto, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(pb!), space: rgb,
      bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    c.interpolationQuality = .high
    c.draw(img, in: CGRect(x: 0, y: 0, width: ancho, height: alto))
    CVPixelBufferUnlockBaseAddress(pb!, [])
    while !entrada.isReadyForMoreMediaData { usleep(2000) }
    ad.append(pb!, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: fps))
  }
}
entrada.markAsFinished()
let listo = DispatchSemaphore(value: 0)
w.finishWriting { listo.signal() }
listo.wait()
if w.status != .completed { print("falló: \(String(describing: w.error))"); exit(1) }
print("\(cuadros.count) cuadros · \(Double(cuadros.count) / Double(fps)) s")
