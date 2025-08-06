'use client';

import { useState, useTransition, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Loader2, Sparkles, X, Image as ImageIcon, FileText, UploadCloud, Check, ArrowRight, ArrowLeft } from 'lucide-react';
import Image from 'next/image';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { generateTagsAction, generateImageAction, generateDescriptionAction } from '@/app/actions';
import { useToast } from "@/hooks/use-toast";
import type { Gig, User } from '@/lib/types';
import { useRouter } from 'next/navigation';
import { gigs, users } from '@/lib/data';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, storage } from '@/lib/firebase';
import { FormSteps } from './form-steps';

const formSchema = z.object({
  title: z.string().min(10, 'Title must be at least 10 characters').max(100, 'Title must be 100 characters or less'),
  category: z.string({ required_error: 'Please select a category.' }),
  description: z.string().min(50, 'Description must be at least 50 characters').max(1000, 'Description must be 1000 characters or less'),
  price: z.coerce.number().min(5, 'Price must be at least $5'),
  deliveryTime: z.coerce.number().min(1, 'Delivery time must be at least 1 day'),
});

type FormValues = z.infer<typeof formSchema>;

interface CreateGigFormProps {
  gig?: Gig;
}

const steps = [
    { id: 1, name: 'Overview', fields: ['title', 'category'] },
    { id: 2, name: 'Description', fields: ['description'] },
    { id: 3, name: 'Media' },
    { id: 4, name: 'Pricing & Tags', fields: ['price', 'deliveryTime'] }
]


export function CreateGigForm({ gig }: CreateGigFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [tags, setTags] = useState<string[]>(gig?.tags || []);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(gig?.imageUrl || null);
  const [isGeneratingTags, startTagsTransition] = useTransition();
  const [isGeneratingImage, startImageTransition] = useTransition();
  const [isUploading, startUploadingTransition] = useTransition();
  const [isGeneratingDescription, startDescriptionTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();
  const [user] = useAuthState(auth);
  const isEditMode = !!gig;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: isEditMode ? {
        title: gig.title,
        description: gig.description,
        category: gig.category,
        price: gig.price,
        deliveryTime: gig.deliveryTime,
    } : {
      title: '',
      description: '',
      price: 5,
      deliveryTime: 1,
    },
  });
  
  useEffect(() => {
    if (isEditMode && gig) {
      form.reset({
        title: gig.title,
        description: gig.description,
        category: gig.category,
        price: gig.price,
        deliveryTime: gig.deliveryTime,
      });
      setTags(gig.tags || []);
      setGeneratedImageUrl(gig.imageUrl || null);
    }
  }, [gig, form, isEditMode]);
  
  
  const nextStep = async () => {
    const fields = steps[currentStep - 1].fields;
    const output = await form.trigger(fields as (keyof FormValues)[], { shouldFocus: true });
    
    if (!output) return;

    if (currentStep < steps.length) {
      setCurrentStep(step => step + 1);
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(step => step - 1);
    }
  }


  const handleGenerateTags = () => {
    const title = form.getValues('title');
    const description = form.getValues('description');

    if (!title || !description) {
      toast({
        variant: "destructive",
        title: "Title and Description required",
        description: "Please fill out the title and description fields before generating tags.",
      })
      return;
    }

    startTagsTransition(async () => {
      const generatedTags = await generateTagsAction({ title, description });
      const newTags = [...new Set([...tags, ...generatedTags])].slice(0, 10);
      setTags(newTags);
       toast({
        title: "Tags Generated!",
        description: "AI-powered tags have been added.",
      })
    });
  };
  
  const handleGenerateDescription = () => {
    const title = form.getValues('title');
    
    if (!title) {
        toast({
            variant: "destructive",
            title: "Title required",
            description: "Please fill out the title field before generating a description.",
        });
        return;
    }

    startDescriptionTransition(async () => {
        const description = await generateDescriptionAction({ title, keywords: tags });
        form.setValue('description', description);
        toast({
            title: "Description Generated!",
            description: "An AI-powered description has been created for you.",
        });
    });
  }

  const uploadImageToStorage = async (imageDataUri: string, gigId: string): Promise<string> => {
    const blob = await (await fetch(imageDataUri)).blob();
    const storageRef = ref(storage, `gigs/${gigId}/image-${Date.now()}.png`);
    await uploadBytes(storageRef, blob);
    const downloadUrl = await getDownloadURL(storageRef);
    return downloadUrl;
  }

  const handleGenerateImage = () => {
    const title = form.getValues('title');
     if (!title) {
      toast({
        variant: "destructive",
        title: "Title required",
        description: "Please fill out the title field before generating an image.",
      })
      return;
    }

    startImageTransition(async () => {
        const result = await generateImageAction(title);
        if (typeof result === 'string') {
            startUploadingTransition(async () => {
                try {
                    const gigId = gig?.id || `gig-${Date.now()}`;
                    const imageUrl = await uploadImageToStorage(result, gigId);
                    setGeneratedImageUrl(imageUrl);
                    toast({
                        title: "Image Uploaded!",
                        description: "Your unique AI-powered image is now stored.",
                    });
                } catch (error) {
                    console.error("Error uploading image:", error);
                    toast({
                        variant: "destructive",
                        title: "Image Upload Failed",
                        description: "Could not upload to Firebase Storage.",
                    });
                }
            });
        } else {
             toast({
                variant: "destructive",
                title: "Image Generation Failed",
                description: result.error || "An unknown error occurred.",
            });
        }
    });
  }

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  async function onSubmit(values: FormValues) {
     if (currentStep < steps.length) {
        await nextStep();
        return;
    }

    if (!user) {
        toast({
            variant: "destructive",
            title: "Not Authenticated",
            description: "You must be logged in to create or edit a gig.",
        });
        return;
    }
    
    if (!generatedImageUrl) {
        toast({
            variant: "destructive",
            title: "Image required",
            description: "Please generate an image for your gig before publishing.",
        });
        setCurrentStep(3); // Go back to media step
        return;
    }

    const freelancerInfo = users.find(u => u.name === user.displayName) || {
        id: user.uid,
        name: user.displayName || 'New Freelancer',
        avatarUrl: user.photoURL || `https://i.pravatar.cc/150?u=${user.uid}`
    };

    if (isEditMode && gig) {
        const gigIndex = gigs.findIndex(g => g.id === gig.id);
        if (gigIndex !== -1) {
            gigs[gigIndex] = {
                ...gigs[gigIndex],
                ...values,
                tags,
                imageUrl: generatedImageUrl,
                images: [generatedImageUrl, ...gigs[gigIndex].images.slice(1)],
            };
        }
    } else {
        const newGig: Gig = {
            id: `gig-${Date.now()}`,
            ...values,
            tags,
            imageUrl: generatedImageUrl,
            images: [generatedImageUrl],
            freelancer: {
                id: freelancerInfo.id,
                name: freelancerInfo.name,
                avatarUrl: freelancerInfo.avatarUrl
            },
            rating: 0,
            totalReviews: 0,
            reviews: [],
        };
        gigs.unshift(newGig);
    }

    toast({
        title: isEditMode ? "Gig Updated!" : "Gig Created!",
        description: isEditMode 
            ? "Your gig has been successfully updated."
            : "Your new gig has been successfully submitted.",
    });

    router.push('/dashboard/gigs');
  }

  const isAiBusy = isGeneratingTags || isGeneratingImage || isGeneratingDescription || isUploading;

  return (
    <div className="container mx-auto py-12 px-4 md:px-6">
      <Card className="max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle className="text-3xl">{isEditMode ? 'Edit Your Gig' : 'Create a New Gig'}</CardTitle>
          <CardDescription>
            {isEditMode ? 'Update the details for your service.' : 'Fill out the details to publish your service on GigLink.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
            <FormSteps steps={steps} currentStep={currentStep} />
            <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 mt-8">
                {currentStep === 1 && (
                    <>
                        <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Gig Title</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. I will design a stunning modern logo" {...field} />
                            </FormControl>
                            <FormDescription>
                                A catchy title that describes your service. This will be used to generate your image and description.
                            </FormDescription>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <FormField
                        control={form.control}
                        name="category"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Category</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a category" />
                                </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                <SelectItem value="Web Development">Web Development</SelectItem>
                                <SelectItem value="Graphic Design">Graphic Design</SelectItem>
                                <SelectItem value="Writing & Translation">Writing & Translation</SelectItem>
                                <SelectItem value="Video & Animation">Video & Animation</SelectItem>
                                </SelectContent>
                            </Select>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    </>
                )}

                {currentStep === 2 && (
                    <div>
                        <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                                <Textarea placeholder="Describe your gig in detail..." className="min-h-[150px]" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                        <Button type="button" variant="outline" size="sm" onClick={handleGenerateDescription} disabled={isAiBusy || !form.watch('title')} className="mt-2">
                            {isGeneratingDescription ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <FileText className="mr-2 h-4 w-4" />
                            )}
                            {isGeneratingDescription ? 'Generating...' : 'Generate Description with AI'}
                        </Button>
                    </div>
                )}
                
                {currentStep === 3 && (
                    <div>
                        <FormLabel>Gig Image</FormLabel>
                        <FormDescription className="mb-2">
                            Generate a unique image for your gig. It will be uploaded automatically.
                        </FormDescription>
                        <Card className="mt-2">
                            <CardContent className="p-2">
                                <div className="aspect-[4/3] w-full bg-muted rounded-md flex items-center justify-center overflow-hidden">
                                    {isGeneratingImage || isUploading ? (
                                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-8 w-8 animate-spin" />
                                            <p>{isUploading ? 'Uploading to cloud...' : 'Generating image...'}</p>
                                        </div>
                                    ) : generatedImageUrl ? (
                                    <Image src={generatedImageUrl} alt="Generated gig image" width={600} height={400} className="object-cover w-full h-full" />
                                    ) : (
                                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                            <ImageIcon className="h-12 w-12" />
                                            <p>Image will appear here</p>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                        <Button type="button" variant="outline" size="sm" onClick={handleGenerateImage} disabled={isAiBusy || !form.watch('title')} className="mt-2">
                        {isGeneratingImage || isUploading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Sparkles className="mr-2 h-4 w-4" />
                        )}
                        {isGeneratingImage ? 'Generating...' : isUploading ? 'Uploading...' : 'Generate & Upload Image'}
                        </Button>
                    </div>
                )}


                {currentStep === 4 && (
                    <>
                        <div className="grid md:grid-cols-2 gap-8">
                            <FormField
                            control={form.control}
                            name="price"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Price ($)</FormLabel>
                                <FormControl>
                                    <Input type="number" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                            <FormField
                            control={form.control}
                            name="deliveryTime"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Delivery Time (days)</FormLabel>
                                <FormControl>
                                    <Input type="number" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                        </div>
                        <div>
                            <FormLabel>Tags</FormLabel>
                            <FormDescription className="mb-2">
                                Help buyers find your service. Add up to 10 relevant tags.
                            </FormDescription>
                            <div className="flex items-center gap-2 mb-2">
                                <Button type="button" variant="outline" size="sm" onClick={handleGenerateTags} disabled={isAiBusy}>
                                {isGeneratingTags ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <Sparkles className="mr-2 h-4 w-4" />
                                )}
                                {isGeneratingTags ? 'Generating...' : 'Generate Tags with AI'}
                                </Button>
                            </div>
                            {tags.length > 0 && (
                                <div className="flex flex-wrap gap-2 p-4 border rounded-md">
                                {tags.map((tag, index) => (
                                    <Badge key={index} variant="secondary" className="text-sm">
                                    {tag}
                                    <button type="button" onClick={() => removeTag(tag)} className="ml-2 rounded-full hover:bg-muted-foreground/20 p-0.5">
                                        <X className="h-3 w-3" />
                                    </button>
                                    </Badge>
                                ))}
                                </div>
                            )}
                        </div>
                    </>
                )}


                <div className="flex justify-between items-center pt-4">
                    <div>
                        {currentStep > 1 && (
                            <Button type="button" onClick={prevStep} variant="outline" className="gap-1">
                                <ArrowLeft className="h-4 w-4"/>
                                Previous
                            </Button>
                        )}
                    </div>
                     <Button type="submit" size="lg" disabled={isAiBusy}>
                        {isAiBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        {currentStep === steps.length ? (isEditMode ? 'Save Changes' : 'Publish Gig') : 'Next Step'}
                        {currentStep < steps.length && <ArrowRight className="ml-2 h-4 w-4"/>}
                    </Button>
                </div>
            </form>
            </Form>
        </CardContent>
      </Card>
    </div>
  );
}
