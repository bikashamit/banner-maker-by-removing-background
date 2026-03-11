const HF_URL = 'https://bikashamit-bg-remover.hf.space/remove-bg';

export type BgRemovalResult = {
  success: boolean;
  objectUrl: string;
  error?: string;
};

export async function removeBackground(file: File): Promise<BgRemovalResult> {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(HF_URL, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    return {
      success: true,
      objectUrl: objectUrl,
    };

  } catch (error) {
    console.error('Background removal failed:', error);
    return {
      success: false,
      objectUrl: '',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}