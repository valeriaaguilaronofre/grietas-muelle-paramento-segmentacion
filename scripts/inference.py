import os
import argparse
import numpy as np
import torch
from torch.utils.data import Dataset, DataLoader
from PIL import Image
import albumentations as A
from albumentations.pytorch import ToTensorV2
import segmentation_models_pytorch as smp
from tqdm import tqdm
import cv2

os.environ['NO_ALBUMENTATIONS_UPDATE'] = '1'


class InferenceDataset(Dataset):
    def __init__(self, images_dir, transform=None):
        self.images_dir = images_dir
        self.transform = transform
        self.images = sorted([f for f in os.listdir(images_dir)
                              if f.lower().endswith(('.jpg', '.jpeg', '.png'))])

    def __len__(self):
        return len(self.images)

    def __getitem__(self, idx):
        img_name = self.images[idx]
        img_path = os.path.join(self.images_dir, img_name)
        image = np.array(Image.open(img_path).convert('RGB'))
        original_size = image.shape[:2]

        if self.transform:
            transformed = self.transform(image=image)
            image_transformed = transformed['image']
        else:
            image_transformed = image

        return image_transformed, image, img_name, original_size


def get_transform(image_size=512):
    return A.Compose([
        A.Resize(image_size, image_size),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def run_inference(model, dataloader, device, output_dir, threshold=0.5):
    model.eval()
    os.makedirs(output_dir, exist_ok=True)

    results = []

    with torch.no_grad():
        pbar = tqdm(dataloader, desc='Processing')
        for images, originals, img_names, original_sizes in pbar:
            images = images.to(device)

            outputs = model(images)
            preds = torch.sigmoid(outputs)

            for i in range(len(images)):
                pred = preds[i].squeeze().cpu().numpy()
                original = originals[i].numpy()
                img_name = img_names[i]
                orig_h, orig_w = original_sizes[0][i].item(), original_sizes[1][i].item()

                pred_resized = cv2.resize(pred, (orig_w, orig_h), interpolation=cv2.INTER_LINEAR)
                mask = (pred_resized > threshold).astype(np.uint8) * 255

                coverage = (mask > 0).sum() / mask.size * 100

                mask_name = os.path.splitext(img_name)[0] + '.png'
                mask_path = os.path.join(output_dir, mask_name)
                cv2.imwrite(mask_path, mask)

                results.append({
                    'image': img_name,
                    'coverage': coverage
                })

                pbar.set_postfix({'coverage': f'{coverage:.1f}%'})

    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('input_dir', type=str, help='Input images directory')
    parser.add_argument('output_dir', type=str, help='Output masks directory')
    parser.add_argument('--model', type=str, default='models/best_model.pth', help='Model path')
    parser.add_argument('--batch-size', type=int, default=1, help='Batch size')
    parser.add_argument('--image-size', type=int, default=512, help='Image size')
    parser.add_argument('--threshold', type=float, default=0.5, help='Confidence threshold')
    args = parser.parse_args()

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f"Device: {device}")
    print(f"Model: {args.model}")
    print(f"Input: {args.input_dir}")
    print(f"Output: {args.output_dir}\n")

    dataset = InferenceDataset(args.input_dir, transform=get_transform(args.image_size))
    dataloader = DataLoader(dataset, batch_size=args.batch_size, shuffle=False, num_workers=0)

    print(f"Found {len(dataset)} images\n")

    model = smp.Unet(
        encoder_name='resnet34',
        encoder_weights=None,
        in_channels=3,
        classes=1,
        activation=None
    )

    checkpoint = torch.load(args.model, map_location=device)
    model.load_state_dict(checkpoint['model_state_dict'])
    model = model.to(device)

    results = run_inference(model, dataloader, device, args.output_dir, args.threshold)

    coverages = [r['coverage'] for r in results]

    print("\nINFERENCE COMPLETE")
    print(f"Processed: {len(results)} images")
    print(f"Mean coverage: {np.mean(coverages):.2f}%")
    print(f"Min coverage:  {np.min(coverages):.2f}%")
    print(f"Max coverage:  {np.max(coverages):.2f}%")
    print(f"\nMasks saved to: {args.output_dir}")


if __name__ == "__main__":
    main()