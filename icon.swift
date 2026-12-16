import AppKit
let im=NSImage(size:NSSize(width:1024,height:1024))
im.lockFocus()
let frame=NSBezierPath(roundedRect:NSRect(x:52,y:52,width:920,height:920),xRadius:205,yRadius:205)
frame.addClip()
NSGradient(colors:[NSColor(calibratedRed:0.055,green:0.047,blue:0.094,alpha:1),NSColor(calibratedRed:0.22,green:0.16,blue:0.28,alpha:1)])!.draw(in:frame,angle:70)
let wave=NSBezierPath()
for (i,h) in [424,660,404,218].enumerated() {
 let y=CGFloat(h)/2
 let x=CGFloat(i)*156+224
 wave.move(to:NSPoint(x:x-y*0.16,y:512-y))
 wave.line(to:NSPoint(x:x+108-y*0.16,y:512-y))
 wave.line(to:NSPoint(x:x+108+y*0.16,y:512+y))
 wave.line(to:NSPoint(x:x+y*0.16,y:512+y))
 wave.close()
}
NSGradient(colors:[NSColor(calibratedRed:1,green:0.28,blue:0.17,alpha:1),NSColor(calibratedRed:1,green:0.62,blue:0.32,alpha:1)])!.draw(in:wave,angle:90)
im.unlockFocus()
try NSBitmapImageRep(data:im.tiffRepresentation!)!.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"dist/icon.png"))
