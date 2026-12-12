import CloudOrNextImg from "./CloudOrNextImg";

const Sizes = {
    sm: { px: 300, box: "h-[120px] w-[120px] md:h-[160px] md:w-[160px]" },
    md: { px: 400, box: "h-[150px] w-[150px] md:h-[220px] md:w-[220px]" },
    lg: { px: 1000, box: "h-[220px] w-[220px] md:h-[320px] md:w-[320px]" },
};

type Props = {
    name: string | null | undefined;
    image: string | null | undefined;
    label?: string; // e.g. "Head Coach"
    size?: keyof typeof Sizes;
};

/** A round photo with a name (and optional role label) underneath. */
export default function PersonPhoto({ name, image, label, size = "md" }: Props) {
    const { px, box } = Sizes[size];
    return (
        <div className="flex flex-col items-center gap-2 text-center">
            {label && <span className="text-sm uppercase tracking-wide text-base-content/70">{label}</span>}
            {image ? (
                <CloudOrNextImg
                    src={image}
                    cloud={image.includes("cloudinary")}
                    alt={`${name ?? label ?? "Person"} photo`}
                    size={px}
                    className={`${box} rounded-full object-cover border border-info-content`}
                />
            ) : (
                <div className={`${box} rounded-full bg-secondary/20 border border-base-content/20`} />
            )}
            <span className="text-lg text-info-content">{name ?? "—"}</span>
        </div>
    );
}
