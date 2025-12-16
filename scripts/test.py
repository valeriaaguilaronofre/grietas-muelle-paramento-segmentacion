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


class DockDataset(Dataset):
    def __init__(self, images_dir, masks_dir, transform=None):
        self.images_dir = images_dir
        self.masks_dir = masks_dir
        self.transform = transform
        self.images = sorted([f for f in os.listdir(images_dir)
                              if f.lower().endswith(('.jpg', '.jpeg', '.png'))])

    def __len__(self):
        return len(self.images)

    def __getitem__(self, idx):
        img_name = self.images[idx]
        img_path = os.path.join(self.images_dir, img_name)
        mask_name = os.path.splitext(img_name)[0] + '.png'
        mask_path = os.path.join(self.masks_dir, mask_name)

        image = np.array(Image.open(img_path).convert('RGB'))
        mask = np.array(Image.open(mask_path).convert('L'))
        mask = (mask > 127).astype(np.float32)

        if self.transform:
            transformed = self.transform(image=image, mask=mask)
            image = transformed['image']
            mask = transformed['mask']

        return image, mask.unsqueeze(0), img_name


def get_transform(image_size=512):
    return A.Compose([
        A.Resize(image_size, image_size),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def dice_score(pred, target, smooth=1e-6):
    pred = (pred > 0.5).float()
    intersection = (pred * target).sum()
    return (2. * intersection + smooth) / (pred.sum() + target.sum() + smooth)


def iou_score(pred, target, smooth=1e-6):
    pred = (pred > 0.5).float()
    intersection = (pred * target).sum()
    union = pred.sum() + target.sum() - intersection
    return (intersection + smooth) / (union + smooth)


def evaluate(model, dataloader, device, save_dir=None):
    model.eval()
    dice_scores = []
    iou_scores = []

    with torch.no_grad():
        pbar = tqdm(dataloader, desc='Testing')
        for images, masks, img_names in pbar:
            images = images.to(device)
            masks = masks.to(device)

            outputs = model(images)
            preds = torch.sigmoid(outputs)

            for i in range(len(images)):
                dice = dice_score(preds[i], masks[i])
                iou = iou_score(preds[i], masks[i])
                dice_scores.append(dice.item())
                iou_scores.append(iou.item())

                if save_dir and i == 0:
                    save_prediction(images[i], masks[i], preds[i], img_names[i], save_dir)

            pbar.set_postfix({'dice': np.mean(dice_scores), 'iou': np.mean(iou_scores)})

    return dice_scores, iou_scores


def save_prediction(image, mask, pred, img_name, save_dir):
    image = image.cpu().numpy().transpose(1, 2, 0)
    image = (image * np.array([0.229, 0.224, 0.225]) + np.array([0.485, 0.456, 0.406]))
    image = (np.clip(image, 0, 1) * 255).astype(np.uint8)

    mask = (mask.squeeze().cpu().numpy() * 255).astype(np.uint8)
    pred = (pred.squeeze().cpu().numpy() * 255).astype(np.uint8)

    combined = np.hstack([image, cv2.cvtColor(mask, cv2.COLOR_GRAY2RGB),
                          cv2.cvtColor(pred, cv2.COLOR_GRAY2RGB)])

    output_path = os.path.join(save_dir, f'{os.path.splitext(img_name)[0]}_result.png')
    cv2.imwrite(output_path, cv2.cvtColor(combined, cv2.COLOR_RGB2BGR))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('data_dir', type=str, help='Path to data directory')
    parser.add_argument('model_path', type=str, help='Path to trained model')
    parser.add_argument('--batch-size', type=int, default=4, help='Batch size')
    parser.add_argument('--image-size', type=int, default=512, help='Image size')
    parser.add_argument('--save-predictions', action='store_true', help='Save prediction visualizations')
    args = parser.parse_args()

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f"Device: {device}")
    print(f"Model: {args.model_path}")

    test_images = os.path.join(args.data_dir, 'test', 'images')
    test_masks = os.path.join(args.data_dir, 'test', 'masks')

    test_dataset = DockDataset(test_images, test_masks, get_transform(args.image_size))
    test_loader = DataLoader(test_dataset, batch_size=args.batch_size, shuffle=False, num_workers=0)

    print(f"Test samples: {len(test_dataset)}\n")

    model = smp.Unet(
        encoder_name='resnet34',
        encoder_weights=None,
        in_channels=3,
        classes=1,
        activation=None
    )

    checkpoint = torch.load(args.model_path, map_location=device)
    model.load_state_dict(checkpoint['model_state_dict'])
    model = model.to(device)

    save_dir = None
    if args.save_predictions:
        save_dir = 'predictions'
        os.makedirs(save_dir, exist_ok=True)
        print(f"Saving predictions to: {save_dir}\n")

    dice_scores, iou_scores = evaluate(model, test_loader, device, save_dir)

    print("\nTEST RESULTS")
    print(f"Dice Score: {np.mean(dice_scores):.4f} ± {np.std(dice_scores):.4f}")
    print(f"IoU Score:  {np.mean(iou_scores):.4f} ± {np.std(iou_scores):.4f}")
    print(f"Min Dice:   {np.min(dice_scores):.4f}")
    print(f"Max Dice:   {np.max(dice_scores):.4f}")


if __name__ == "__main__":
    main()
