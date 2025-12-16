import os
import argparse
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from PIL import Image
import albumentations as A
from albumentations.pytorch import ToTensorV2
import segmentation_models_pytorch as smp
from tqdm import tqdm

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

        return image, mask.unsqueeze(0)


def get_training_transform(image_size=512):
    return A.Compose([
        A.Resize(image_size, image_size),
        A.HorizontalFlip(p=0.5),
        A.VerticalFlip(p=0.5),
        A.RandomRotate90(p=0.5),
        A.ShiftScaleRotate(shift_limit=0.1, scale_limit=0.1, rotate_limit=15, p=0.5),
        A.RandomBrightnessContrast(p=0.3),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def get_validation_transform(image_size=512):
    return A.Compose([
        A.Resize(image_size, image_size),
        A.Normalize(mean=(0.485, 0.456, 0.406), std=(0.229, 0.224, 0.225)),
        ToTensorV2(),
    ])


def dice_score(pred, target, smooth=1e-6):
    pred = (pred > 0.5).float()
    intersection = (pred * target).sum()
    return (2. * intersection + smooth) / (pred.sum() + target.sum() + smooth)


class DiceLoss(nn.Module):
    def __init__(self):
        super().__init__()

    def forward(self, pred, target, smooth=1e-6):
        pred = torch.sigmoid(pred)
        intersection = (pred * target).sum()
        return 1 - (2. * intersection + smooth) / (pred.sum() + target.sum() + smooth)


def train_epoch(model, dataloader, optimizer, criterion, device):
    model.train()
    losses = []
    dice_scores = []

    pbar = tqdm(dataloader, desc='Training')
    for images, masks in pbar:
        images = images.to(device)
        masks = masks.to(device)

        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, masks)

        loss.backward()
        optimizer.step()

        with torch.no_grad():
            dice = dice_score(torch.sigmoid(outputs), masks)

        losses.append(loss.item())
        dice_scores.append(dice.item())
        pbar.set_postfix({'loss': np.mean(losses), 'dice': np.mean(dice_scores)})

    return np.mean(losses), np.mean(dice_scores)


def validate_epoch(model, dataloader, criterion, device):
    model.eval()
    losses = []
    dice_scores = []

    with torch.no_grad():
        pbar = tqdm(dataloader, desc='Validation')
        for images, masks in pbar:
            images = images.to(device)
            masks = masks.to(device)

            outputs = model(images)
            loss = criterion(outputs, masks)
            dice = dice_score(torch.sigmoid(outputs), masks)

            losses.append(loss.item())
            dice_scores.append(dice.item())
            pbar.set_postfix({'loss': np.mean(losses), 'dice': np.mean(dice_scores)})

    return np.mean(losses), np.mean(dice_scores)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('data_dir', type=str, help='Path to data directory')
    parser.add_argument('--epochs', type=int, default=50, help='Number of epochs')
    parser.add_argument('--batch-size', type=int, default=4, help='Batch size')
    parser.add_argument('--lr', type=float, default=1e-4, help='Learning rate')
    parser.add_argument('--image-size', type=int, default=512, help='Image size')
    args = parser.parse_args()

    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    print(f"Device: {device}")

    train_images = os.path.join(args.data_dir, 'train', 'images')
    train_masks = os.path.join(args.data_dir, 'train', 'masks')
    val_images = os.path.join(args.data_dir, 'val', 'images')
    val_masks = os.path.join(args.data_dir, 'val', 'masks')

    train_dataset = DockDataset(train_images, train_masks, get_training_transform(args.image_size))
    val_dataset = DockDataset(val_images, val_masks, get_validation_transform(args.image_size))

    train_loader = DataLoader(train_dataset, batch_size=args.batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_dataset, batch_size=args.batch_size, shuffle=False, num_workers=0)

    print(f"Training samples: {len(train_dataset)}")
    print(f"Validation samples: {len(val_dataset)}")

    model = smp.Unet(
        encoder_name='resnet34',
        encoder_weights='imagenet',
        in_channels=3,
        classes=1,
        activation=None
    )
    model = model.to(device)

    criterion = DiceLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=args.lr)

    os.makedirs('models', exist_ok=True)
    best_dice = 0.0

    print(f"\nTraining for {args.epochs} epochs")
    for epoch in range(args.epochs):
        print(f"\nEpoch {epoch+1}/{args.epochs}")

        train_loss, train_dice = train_epoch(model, train_loader, optimizer, criterion, device)
        val_loss, val_dice = validate_epoch(model, val_loader, criterion, device)

        print(f"Train Loss: {train_loss:.4f} | Train Dice: {train_dice:.4f}")
        print(f"Val Loss: {val_loss:.4f} | Val Dice: {val_dice:.4f}")

        if val_dice > best_dice:
            best_dice = val_dice
            torch.save({
                'epoch': epoch + 1,
                'model_state_dict': model.state_dict(),
                'optimizer_state_dict': optimizer.state_dict(),
                'val_dice': val_dice,
            }, 'models/best_model.pth')
            print(f"Saved best model (Dice: {best_dice:.4f})")

    print(f"\n{'='*70}")
    print(f"Training complete! Best Dice Score: {best_dice:.4f}")
    print(f"Model saved to: models/best_model.pth")


if __name__ == "__main__":
    main()
