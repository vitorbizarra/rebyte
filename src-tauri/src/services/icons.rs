//! Reads the icon of a program, the way File Explorer shows it.
#![allow(unsafe_code)]

use std::path::Path;

use windows::{
    Win32::{
        Foundation::{E_FAIL, SIZE},
        Graphics::Gdi::{
            BI_RGB, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC,
            DeleteObject, GetDIBits, HBITMAP,
        },
        UI::Shell::{IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_ICONONLY},
    },
    core::{HSTRING, Result},
};

use super::com::Com;

/// Shown at 16, so it stays sharp on screens scaled up to 200%.
pub const SIDE: usize = 32;

/// `SIDE` rows of `SIDE` pixels, from the top left. Each is red, green, blue, alpha.
pub fn of_program(path: &Path) -> Result<Vec<u8>> {
    let _com = Com::start()?;
    let side = SIDE as i32;
    // SAFETY: COM is running, and `path` outlives the call.
    let bitmap = Bitmap(unsafe {
        let item: IShellItemImageFactory = SHCreateItemFromParsingName(&HSTRING::from(path), None)?;
        item.GetImage(SIZE { cx: side, cy: side }, SIIGBF_ICONONLY)?
    });
    let mut pixels = bitmap.read()?;
    for pixel in pixels.as_chunks_mut::<4>().0 {
        // Windows stores blue first, and colours already darkened by the alpha.
        pixel.swap(0, 2);
        let alpha = u32::from(pixel[3]);
        for color in &mut pixel[..3] {
            let full = (u32::from(*color) * 255).checked_div(alpha).unwrap_or(0);
            *color = full.min(255) as u8;
        }
    }
    Ok(pixels)
}

struct Bitmap(HBITMAP);

impl Bitmap {
    fn read(&self) -> Result<Vec<u8>> {
        let mut pixels = vec![0; SIDE * SIDE * 4];
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: SIDE as i32,
                // Negative means from the top down.
                biHeight: -(SIDE as i32),
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        // SAFETY: `pixels` holds exactly the rows that `info` describes, and the
        // drawing context is deleted right after its only use.
        let rows = unsafe {
            let context = CreateCompatibleDC(None);
            let rows = GetDIBits(
                context,
                self.0,
                0,
                SIDE as u32,
                Some(pixels.as_mut_ptr().cast()),
                &mut info,
                DIB_RGB_COLORS,
            );
            let _ = DeleteDC(context);
            rows
        };
        if rows == SIDE as i32 {
            Ok(pixels)
        } else {
            Err(E_FAIL.into())
        }
    }
}

impl Drop for Bitmap {
    fn drop(&mut self) {
        // SAFETY: this is the only owner, and nothing has it selected.
        let _ = unsafe { DeleteObject(self.0.into()) };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_an_icon_with_a_shape() {
        let windows = std::env::var("SystemRoot").unwrap();
        let icon = of_program(&Path::new(&windows).join("explorer.exe")).unwrap();
        assert_eq!(icon.len(), SIDE * SIDE * 4);
        let (pixels, _) = icon.as_chunks::<4>();
        let visible = pixels.iter().filter(|pixel| pixel[3] > 0).count();
        // Neither empty nor a full square, so the transparency survived.
        assert!((100..SIDE * SIDE).contains(&visible), "{visible}");
        assert!(pixels.iter().any(|pixel| pixel[..3] != [0; 3]));
    }

    #[test]
    fn fails_without_a_file() {
        assert!(of_program(Path::new(r"C:\rebyte-does-not-exist.exe")).is_err());
    }
}
